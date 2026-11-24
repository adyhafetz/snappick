import { Asset } from 'expo-asset';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { toByteArray } from 'base64-js';
import jpeg from 'jpeg-js';
import { loadTensorflowModel, type TensorflowModel } from 'react-native-fast-tflite';

import manifestJson from '@/assets/models/model_manifest.json';
import type { Detection, ModelManifest } from './types';
import { createInputTensor, createTransform, type RgbaImage } from './preprocess';
import { classWiseNms, decodeYoloOutput, toDetections } from './postprocess';
import { parseManifest, validateManifestAgainstTensors } from './manifest';
import {
  getActiveModelVersion,
  getActiveModelConfig,
  rollbackToBundledFallback,
  BUNDLED_FALLBACK_VERSION,
} from './manager';

// The bundled baseline model (v0) stays in assets/models, outside Expo Router's route tree. Metro needs a static
// require() with a literal path for a bundled binary, so this path cannot come from the manifest's `file` field.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const MODEL_ASSET = require('../../../assets/models/waste_detector_v0.tflite');

/**
 * The native TFLite loader only reads URLs and file paths. In a release build the bundled asset resolves to a bare
 * resource name (not a URL), so copy it to a cache file with expo-asset first and load that file. In a debug build the
 * asset is an http URL from Metro and is copied the same way.
 */
async function bundledModelUrl(): Promise<string> {
  const asset = Asset.fromModule(MODEL_ASSET);
  await asset.downloadAsync();
  if (!asset.localUri) throw new Error('The bundled detector model could not be copied to a local file.');
  return asset.localUri;
}

export type ScanTimings = { preprocessMs: number; inferenceMs: number; decodeNmsMs: number };
export type ScanResult = { detections: Detection[]; timings: ScanTimings; imageWidth: number; imageHeight: number; manifest: ModelManifest };

let bundledModelPromise: Promise<{ model: TensorflowModel; manifest: ModelManifest }> | undefined;
// The loaded downloaded model, remembered per version so switching versions loads the new one straight away.
let activeModel: { version: string; promise: Promise<{ model: TensorflowModel; manifest: ModelManifest }> } | undefined;

export async function loadBundledDetector(): Promise<{ model: TensorflowModel; manifest: ModelManifest }> {
  if (!bundledModelPromise) {
    bundledModelPromise = (async () => {
      const manifest = parseManifest(manifestJson);
      const model = await loadTensorflowModel({ url: await bundledModelUrl() }, []);
      const input = model.inputs[0];
      const output = model.outputs[0];
      if (!input || !output) throw new Error('Bundled model has no input or output tensor.');
      validateManifestAgainstTensors(manifest, input, output);
      return { model, manifest };
    })().catch((error) => {
      bundledModelPromise = undefined;
      throw error;
    });
  }
  return bundledModelPromise;
}

export async function loadActiveDetector(): Promise<{ model: TensorflowModel; manifest: ModelManifest }> {
  const activeVersion = await getActiveModelVersion();
  if (activeVersion === BUNDLED_FALLBACK_VERSION) {
    return loadBundledDetector();
  }

  if (!activeModel || activeModel.version !== activeVersion) {
    const promise = (async () => {
      try {
        const config = await getActiveModelConfig();
        if (!config || config.version !== activeVersion || !config.localUri) {
          throw new Error(`No downloaded model file for active version ${activeVersion}`);
        }

        // A downloaded model reuses the bundled manifest (labels, tensor layout, NMS). Only its thresholds can differ, and
        // a registry row with no thresholds ({}) keeps the bundled ones. The tensor check below still applies.
        const registered = config.manifest?.thresholds as Partial<typeof manifestJson.thresholds> | undefined;
        const manifest = parseManifest({
          ...manifestJson,
          version: activeVersion,
          file: config.localUri.split('/').pop() || manifestJson.file,
          thresholds: registered?.default ? { ...manifestJson.thresholds, ...registered } : manifestJson.thresholds,
        });

        const model = await loadTensorflowModel({ url: config.localUri }, []);
        const input = model.inputs[0];
        const output = model.outputs[0];
        if (!input || !output) throw new Error('Remote model has no input or output tensor.');
        validateManifestAgainstTensors(manifest, input, output);
        return { model, manifest };
      } catch (err) {
        console.warn(`Failed loading remote model ${activeVersion}, falling back to bundled v0:`, err);
        await rollbackToBundledFallback();
        return loadBundledDetector();
      }
    })().catch(async () => {
      activeModel = undefined;
      return loadBundledDetector();
    });
    activeModel = { version: activeVersion, promise };
  }

  return activeModel.promise;
}

async function prepareJpeg(uri: string, width: number, height: number, manifest: ModelManifest): Promise<{ image: RgbaImage; encodedWidth: number; encodedHeight: number }> {
  const target = manifest.input;
  const actions = manifest.input.resize === 'centre_crop'
    ? [{ crop: { originX: Math.max(0, (width - Math.min(width, height)) / 2), originY: Math.max(0, (height - Math.min(width, height)) / 2), width: Math.min(width, height), height: Math.min(width, height) } }, { resize: { width: target.width, height: target.height } }]
    : width / height > target.width / target.height
      ? [{ resize: { width: target.width } }]
      : [{ resize: { height: target.height } }];
  const output = await manipulateAsync(uri, actions, { base64: true, compress: 1, format: SaveFormat.JPEG });
  if (!output.base64) throw new Error('The image could not be decoded for offline scanning.');
  const decoded = jpeg.decode(toByteArray(output.base64), { useTArray: true });
  return { image: { width: decoded.width, height: decoded.height, data: decoded.data }, encodedWidth: output.width, encodedHeight: output.height };
}

export async function scanPhoto(uri: string, width: number, height: number): Promise<ScanResult> {
  const active = await loadActiveDetector();
  try {
    return await runScan(active, uri, width, height);
  } catch (error) {
    // A downloaded model that fails while running falls back to the built-in v0 detector, then the scan is retried.
    if (active.manifest.version === BUNDLED_FALLBACK_VERSION) throw error;
    console.warn(`Detector ${active.manifest.version} failed while scanning, falling back to v0:`, error);
    await rollbackToBundledFallback();
    activeModel = undefined;
    return runScan(await loadBundledDetector(), uri, width, height);
  }
}

async function runScan(
  { model, manifest }: { model: TensorflowModel; manifest: ModelManifest },
  uri: string,
  width: number,
  height: number,
): Promise<ScanResult> {
  const preprocessStart = globalThis.performance?.now?.() ?? Date.now();
  const prepared = await prepareJpeg(uri, width, height, manifest);
  const input = createInputTensor(prepared.image, manifest);
  const originalTransform = createTransform(width, height, manifest.input.resize, manifest.input.width, manifest.input.height);
  const preprocessMs = (globalThis.performance?.now?.() ?? Date.now()) - preprocessStart;
  const inferenceStart = globalThis.performance?.now?.() ?? Date.now();
  const outputs = await model.run([input.buffer]);
  const inferenceMs = (globalThis.performance?.now?.() ?? Date.now()) - inferenceStart;
  if (!outputs[0]) throw new Error('The detector returned no output tensor.');
  const decodeStart = globalThis.performance?.now?.() ?? Date.now();
  const raw = decodeYoloOutput(new Float32Array(outputs[0]), manifest, originalTransform);
  const kept = manifest.output.postprocess_in_model ? raw : classWiseNms(raw, manifest.nms.iou, manifest.nms.max_boxes);
  const detections = toDetections(kept, manifest);
  const decodeNmsMs = (globalThis.performance?.now?.() ?? Date.now()) - decodeStart;
  return { detections, timings: { preprocessMs, inferenceMs, decodeNmsMs }, imageWidth: width, imageHeight: height, manifest };
}
