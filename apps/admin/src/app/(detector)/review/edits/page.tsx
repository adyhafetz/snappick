'use client';

import React, { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import {
  Camera,
  Check,
  Cylinder,
  Download,
  FileText,
  Leaf,
  Milk,
  RefreshCw,
  Trash2,
  Wine,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ReviewTabs } from '@/components/lab/ReviewTabs';

const WASTE_CLASSES = [
  { id: 'plastic', label: 'Plastic', icon: Milk },
  { id: 'glass', label: 'Glass', icon: Wine },
  { id: 'metal', label: 'Metal', icon: Cylinder },
  { id: 'paper', label: 'Paper & cardboard', icon: FileText },
  { id: 'food_waste', label: 'Food waste', icon: Leaf },
  { id: 'general_waste', label: 'General waste', icon: Trash2 },
];

/** The name people read for a stored class: "food_waste" shows as "Food waste". */
const classLabel = (id: string | null | undefined): string =>
  WASTE_CLASSES.find((c) => c.id === (id ?? '').toLowerCase())?.label ?? (id ?? '').replace(/_/g, ' ');

interface PendingReviewItem {
  id: string;
  scan_id: string;
  feedback_type: string;
  original_model_label: string;
  corrected_app_class: string | null;
  created_at: string;
  selected_class: string;
  image_url: string | null;
  scans?: {
    image_path: string | null;
    image_width: number;
    image_height: number;
  } | null;
}

interface ReadySampleItem {
  id: string;
  image_path: string | null;
  image_url?: string | null;
  created_at: string;
  labels: string[];
}

export default function CommunityReviewPage() {
  const [loading, setLoading] = useState(true);
  const [readyCount, setReadyCount] = useState<number>(0);
  // Verified images added since the latest trained model, so the admin knows when retraining is worthwhile.
  const [sinceLast, setSinceLast] = useState<{ version: string; count: number } | null>(null);
  const [pendingReviews, setPendingReviews] = useState<PendingReviewItem[]>([]);
  const [readySamples, setReadySamples] = useState<ReadySampleItem[]>([]);
  const [activeTab, setActiveTab] = useState<'pending' | 'ready'>('pending');
  const [notice, setNotice] = useState<string | null>(null);
  const [actionBusy, setActionBusy] = useState<string | null>(null);
  const BUCKET_TARGET = 200; // same threshold as get_ml_retraining_trigger_stats()

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Fetch consented scans
      const { data: scans } = await supabase
        .from('scans')
        .select('id, image_path, created_at')
        .eq('image_storage_consent', true)
        .eq('training_opt_in', true)
        .not('image_path', 'is', null)
        .order('created_at', { ascending: false });

      const scanList = scans || [];
      const scanIds = scanList.map((s) => s.id);

      // 2. Fetch feedback (corrections)
      const { data: feedback } = await supabase
        .from('label_feedback')
        .select(`
          id,
          scan_id,
          feedback_type,
          original_model_label,
          corrected_app_class,
          collector_verified_at,
          created_at,
          scans (
            image_path,
            image_width,
            image_height
          )
        `)
        .order('created_at', { ascending: false });

      const allFeedback = feedback || [];

      // Detections
      const detectionMap: Record<string, string[]> = {};
      if (scanIds.length > 0) {
        const { data: detections } = await supabase
          .from('detections')
          .select('scan_id, app_class, model_label')
          .in('scan_id', scanIds);

        (detections || []).forEach((d) => {
          const arr = detectionMap[d.scan_id] || [];
          arr.push(d.app_class || d.model_label);
          detectionMap[d.scan_id] = arr;
        });
      }

      // Filter unverified items: user edited/removed label and admin hasn't confirmed yet
      const unverified = allFeedback.filter(
        (f) =>
          (f.feedback_type === 'change_label' || f.feedback_type === 'remove') &&
          !f.collector_verified_at
      );

      // Generate signed image URLs for unverified items
      const enrichedPending: PendingReviewItem[] = [];
      for (const item of unverified) {
        let signedUrl: string | null = null;
        const imgPath = (item.scans as unknown as { image_path: string | null } | null)?.image_path;
        if (imgPath) {
          try {
            const { data: signed } = await supabase.storage.from('scans').createSignedUrl(imgPath, 3600);
            signedUrl = signed?.signedUrl ?? null;
          } catch {
            // ignore signed URL error
          }
        }

        enrichedPending.push({
          id: item.id,
          scan_id: item.scan_id,
          feedback_type: item.feedback_type,
          original_model_label: item.original_model_label,
          corrected_app_class: item.corrected_app_class,
          created_at: item.created_at,
          // For a removal nothing is selected: the default action is "Keep removed".
          selected_class:
            item.feedback_type === 'remove'
              ? ''
              : item.corrected_app_class || item.original_model_label || 'plastic',
          image_url: signedUrl,
          scans: item.scans as unknown as {
            image_path: string | null;
            image_width: number;
            image_height: number;
          } | null,
        });
      }

      setPendingReviews(enrichedPending);

      // Scans ready for training: consented, and no pending unverified edits!
      const unverifiedScanIdSet = new Set(unverified.map((u) => u.scan_id));
      const readyScans = scanList.filter((s) => !unverifiedScanIdSet.has(s.id));

      setReadyCount(readyScans.length);

      const { data: lastModel } = await supabase
        .from('model_versions')
        .select('version, created_at')
        .neq('version', 'v0')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (lastModel) {
        const trainedAt = new Date(lastModel.created_at).getTime();
        setSinceLast({
          version: String(lastModel.version),
          count: readyScans.filter((s) => new Date(s.created_at).getTime() > trainedAt).length,
        });
      } else {
        setSinceLast(null);
      }
      setReadySamples(
        readyScans.map((s) => ({
          id: s.id,
          image_path: s.image_path,
          created_at: s.created_at,
          labels: detectionMap[s.id] || ['clean_item'],
        }))
      );
    } catch (err) {
      console.warn('Failed to load dataset data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Handle label selection for a pending review item (admin tweak)
  function handleSelectMaterial(itemId: string, materialId: string) {
    setPendingReviews((prev) =>
      prev.map((item) => (item.id === itemId ? { ...item, selected_class: materialId } : item))
    );
  }

  // Admin approves / confirms the edited label -> moves to ready dataset
  async function handleConfirmLabel(item: PendingReviewItem) {
    setActionBusy(item.id);
    setNotice(null);
    try {
      const isRemoval = item.feedback_type === 'remove';
      const restoreClass = item.selected_class;

      // A removal stays a removal ("Keep removed") unless the admin picks a class to restore it as.
      const patch =
        isRemoval && !restoreClass
          ? { collector_verified_at: new Date().toISOString() }
          : {
              corrected_app_class: restoreClass,
              feedback_type: 'change_label',
              collector_verified_at: new Date().toISOString(),
            };

      const { error } = await supabase.from('label_feedback').update(patch).eq('id', item.id);

      if (error) throw error;

      setNotice(
        isRemoval && !restoreClass
          ? 'Removal kept. The item will not be used for training.'
          : `Label verified as '${classLabel(restoreClass)}'. Added to the photos ready for training.`
      );
      await loadData();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Verification failed');
    } finally {
      setActionBusy(null);
    }
  }

  // Admin discards an incorrect user edit
  async function handleDiscardItem(item: PendingReviewItem) {
    setActionBusy(item.id);
    try {
      const { error } = await supabase
        .from('label_feedback')
        .update({
          collector_verified_at: new Date().toISOString(),
          feedback_type: 'discarded',
        })
        .eq('id', item.id);

      if (error) throw error;
      setNotice('User edit discarded.');
      await loadData();
    } catch (err: unknown) {
      alert(err instanceof Error ? err.message : 'Discard failed');
    } finally {
      setActionBusy(null);
    }
  }

  const progress = Math.min(100, Math.round((readyCount / BUCKET_TARGET) * 100));

  const tabs = [
    { id: 'pending' as const, label: 'Review', count: pendingReviews.length },
    { id: 'ready' as const, label: 'Ready for training', count: readyCount },
  ];

  return (
    <>
      <ReviewTabs />
      {/* Header */}
      <div className="flex items-center justify-between gap-3 mb-6">
        <h1 className="text-3xl font-black text-[#183e48] tracking-tight">Review</h1>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={() => void loadData()}
            disabled={loading}
            aria-label="Refresh"
            className="h-9 w-9 p-0 rounded-xl bg-white border-border/80"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-primary' : 'text-primary'} />
          </Button>
          <a href="/api/lab/community/export" download="snappick-dataset-bundle.json" aria-label="Export">
            <Button
              variant="outline"
              size="sm"
              className="h-9 w-9 p-0 rounded-xl bg-white border-border/80"
              tabIndex={-1}
            >
              <Download size={14} className="text-primary" />
            </Button>
          </a>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex p-1 rounded-2xl bg-[#e8efe9] mb-5 gap-1">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`h-9 px-4 rounded-xl text-xs font-bold flex items-center gap-2 transition-colors ${
              activeTab === tab.id
                ? 'bg-white text-[#183e48] shadow-xs'
                : 'text-muted-foreground hover:text-[#183e48]'
            }`}
          >
            {tab.label}
            <span
              className={`min-w-[20px] h-5 px-1.5 rounded-full text-[10px] flex items-center justify-center ${
                tab.id === 'pending' && tab.count > 0
                  ? 'bg-amber-500/15 text-amber-700'
                  : 'bg-primary/10 text-primary'
              }`}
            >
              {tab.count}
            </span>
          </button>
        ))}
      </div>

      {/* Review */}
      {activeTab === 'pending' &&
        (pendingReviews.length === 0 ? (
          <Card className="p-5 rounded-3xl border border-dashed border-border/80 bg-white/60 flex flex-col items-center justify-center text-center">
            <span className="text-sm font-bold text-[#183e48]">Nothing to review</span>
            <span className="text-xs text-muted-foreground mt-1">When someone changes or removes an item the app found, it appears here for you to check.</span>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {pendingReviews.map((item, i) => (
              <Card
                key={item.id}
                style={{ animationDelay: `${Math.min(i, 5) * 70}ms` }}
                className="animate-appear p-4 rounded-3xl bg-white border border-border/80 shadow-xs"
              >
                <div className="flex gap-4 mb-4">
                  <div className="h-24 w-24 rounded-2xl bg-secondary/60 border border-border/80 shrink-0 overflow-hidden flex items-center justify-center">
                    {item.image_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={item.image_url} alt="Scan" className="h-full w-full object-cover" />
                    ) : (
                      <Camera size={20} className="text-[#8a9ea0]" />
                    )}
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-center gap-1">
                    <span className="text-xs font-medium text-muted-foreground line-through capitalize">
                      {classLabel(item.original_model_label) || 'Unknown'}
                    </span>
                    <span className="text-lg font-black text-[#183e48] tracking-tight capitalize">
                      {item.corrected_app_class ? classLabel(item.corrected_app_class) : 'Removed'}
                    </span>
                    <span className="text-[11px] font-medium text-muted-foreground">
                      {new Date(item.created_at).toLocaleDateString([], {
                        month: 'short',
                        day: 'numeric',
                      })}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-1.5 mb-4">
                  {WASTE_CLASSES.map((mat) => {
                    const selected = item.selected_class.toLowerCase() === mat.id;
                    return (
                      <button
                        key={mat.id}
                        type="button"
                        onClick={() => handleSelectMaterial(item.id, mat.id)}
                        className={`h-8 px-3 rounded-full text-[11px] font-bold border transition-colors ${
                          selected
                            ? 'bg-primary text-white border-primary'
                            : 'bg-secondary/40 text-foreground border-border/60 hover:bg-secondary/80'
                        }`}
                      >
                        {mat.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleDiscardItem(item)}
                    disabled={actionBusy === item.id}
                    aria-label="Discard"
                    className="h-10 w-10 p-0 rounded-xl text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 size={15} />
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => handleConfirmLabel(item)}
                    disabled={actionBusy === item.id}
                    className="flex-1 h-10 rounded-xl font-bold text-xs gap-1.5 bg-primary hover:bg-primary-dark text-white"
                  >
                    <Check size={14} />
                    {item.feedback_type === 'remove'
                      ? item.selected_class
                        ? `Restore as ${classLabel(item.selected_class)}`
                        : 'Keep removed'
                      : 'Confirm'}
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        ))}

      {/* Ready */}
      {activeTab === 'ready' &&
        (readySamples.length === 0 ? (
          <Card className="p-5 rounded-3xl border border-dashed border-border/80 bg-white/60 flex flex-col items-center justify-center text-center">
            <span className="text-sm font-bold text-[#183e48]">No photos ready yet</span>
            <span className="text-xs text-muted-foreground mt-1">Checked photos from people who turned on AI Model Training collect here and are used for the next detector.</span>
          </Card>
        ) : (
          <div className="space-y-2.5">
            {readySamples.map((sample) => (
              <Card
                key={sample.id}
                className="p-3.5 rounded-3xl bg-white border border-border/80 shadow-xs flex items-center justify-between"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="h-11 w-11 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center shrink-0">
                    <Camera size={19} color="#19806d" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-black text-[#183e48] tracking-tight truncate">
                      {sample.image_path?.split('/').pop() || sample.id.slice(0, 8)}
                    </div>
                    <div className="text-xs font-medium text-muted-foreground mt-0.5 capitalize truncate">
                      {[...new Set(sample.labels)].map(classLabel).join(', ')}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-medium text-muted-foreground shrink-0 ml-3">
                  {new Date(sample.created_at).toLocaleDateString([], {
                    month: 'short',
                    day: 'numeric',
                  })}
                </span>
              </Card>
            ))}
          </div>
        ))}

    </>
  );
}
