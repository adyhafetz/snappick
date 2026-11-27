-- The two accounts to sign in with, aisyah.rahman@example.com and weijie.lim@example.com, in every pickup state, so every
-- screen of the app has something to show. Part 2 of the seeder: scripts/db-seed.mjs runs it after community.sql (which
-- creates the accounts) in the same transaction. Each of the two is the requester of one group and the collector of the
-- other. Four more residents have open requests on the Collect map. Open and active requests stay valid for 7 to 14 days;
-- after that the scheduled jobs expire them, as they would real ones. The proof photos named here are uploaded by
-- db-seed.mjs.

DO $$
DECLARE
  user_a uuid;
  user_b uuid;
  rule_id uuid;
  rule_ver integer;
  
  -- Perak District IDs
  dist_kinta uuid;
  dist_kampar uuid;
  dist_manjung uuid;
  dist_batang uuid;
  dist_kk uuid;
  dist_larut uuid;
  dist_hilir uuid;
  dist_kerian uuid;
  dist_hulu uuid;
  dist_bagan uuid;
  residents uuid[] := '{}';

  -- IDs for Aisyah as requester
  r_a_pending  uuid := 'a0000000-0000-4000-8000-000000000001'::uuid;
  r_a_accepted uuid := 'a0000000-0000-4000-8000-000000000002'::uuid;
  r_a_in_prog  uuid := 'a0000000-0000-4000-8000-000000000003'::uuid;
  r_a_review   uuid := 'a0000000-0000-4000-8000-000000000004'::uuid;
  r_a_completed uuid := 'a0000000-0000-4000-8000-000000000005'::uuid;
  r_a_disputed uuid := 'a0000000-0000-4000-8000-000000000006'::uuid;
  r_a_cancelled uuid := 'a0000000-0000-4000-8000-000000000007'::uuid;

  -- IDs for Wei Jie as requester (Aisyah as collector)
  r_b_accepted uuid := 'b0000000-0000-4000-8000-000000000001'::uuid;
  r_b_in_prog  uuid := 'b0000000-0000-4000-8000-000000000002'::uuid;
  r_b_review   uuid := 'b0000000-0000-4000-8000-000000000003'::uuid;
  r_b_completed uuid := 'b0000000-0000-4000-8000-000000000004'::uuid;
  r_b_disputed uuid := 'b0000000-0000-4000-8000-000000000005'::uuid;

  -- Open marketplace requests (four other residents, open to claim)
  m_open_1 uuid := 'c0000000-0000-4000-8000-000000000001'::uuid;
  m_open_2 uuid := 'c0000000-0000-4000-8000-000000000002'::uuid;
  m_open_3 uuid := 'c0000000-0000-4000-8000-000000000003'::uuid;
  m_open_4 uuid := 'c0000000-0000-4000-8000-000000000004'::uuid;

  -- Scan IDs for Aisyah
  s_a_1 uuid := 'd0000000-0000-4000-8000-000000000001'::uuid;
  s_a_2 uuid := 'd0000000-0000-4000-8000-000000000002'::uuid;
  s_a_3 uuid := 'd0000000-0000-4000-8000-000000000003'::uuid;
  s_a_4 uuid := 'd0000000-0000-4000-8000-000000000004'::uuid;

  -- Scan IDs for Wei Jie
  s_b_1 uuid := 'd0000000-0000-4000-8000-000000000011'::uuid;
  s_b_2 uuid := 'd0000000-0000-4000-8000-000000000012'::uuid;
  s_b_3 uuid := 'd0000000-0000-4000-8000-000000000013'::uuid;

BEGIN
  -- 1. The accounts made by community.sql
  SELECT id INTO user_a FROM auth.users WHERE email = 'aisyah.rahman@example.com' AND raw_app_meta_data ->> 'seeded' = 'true';
  SELECT id INTO user_b FROM auth.users WHERE email = 'weijie.lim@example.com' AND raw_app_meta_data ->> 'seeded' = 'true';
  IF user_a IS NULL OR user_b IS NULL THEN
    RAISE EXCEPTION 'The seeded accounts are missing: run community.sql first (scripts/db-seed.mjs does both).';
  END IF;
  FOR i IN 2..5 LOOP
    residents := residents || ('5eed0001-0000-4000-8000-' || lpad(i::text, 12, '0'))::uuid;
  END LOOP;

  -- 3. Resolve Reference Data
  SELECT id, version INTO rule_id, rule_ver FROM public.pbt_rule_sets WHERE is_active ORDER BY created_at LIMIT 1;
  SELECT id INTO dist_kinta FROM public.perak_districts WHERE name = 'Kinta';
  SELECT id INTO dist_kampar FROM public.perak_districts WHERE name = 'Kampar';
  SELECT id INTO dist_manjung FROM public.perak_districts WHERE name = 'Manjung';
  SELECT id INTO dist_batang FROM public.perak_districts WHERE name = 'Batang Padang';
  SELECT id INTO dist_kk FROM public.perak_districts WHERE name = 'Kuala Kangsar';
  SELECT id INTO dist_larut FROM public.perak_districts WHERE name = 'Larut, Matang dan Selama';
  SELECT id INTO dist_hilir FROM public.perak_districts WHERE name = 'Hilir Perak';
  SELECT id INTO dist_kerian FROM public.perak_districts WHERE name = 'Kerian';
  SELECT id INTO dist_hulu FROM public.perak_districts WHERE name = 'Hulu Perak';
  SELECT id INTO dist_bagan FROM public.perak_districts WHERE name = 'Bagan Datuk';

  -- 4. Seed Scans & Detections for Aisyah (Home screen stats)
  INSERT INTO public.scans (
    id, user_id, model_version, rule_set_id, rule_set_version,
    image_storage_consent, training_opt_in, image_width, image_height,
    preprocess_ms, inference_ms, retention_date, created_at
  ) VALUES
    (s_a_1, user_a, 'v0', rule_id, rule_ver, true, true, 1080, 1920, 12, 45, now() + interval '30 days', now() - interval '2 hours'),
    (s_a_2, user_a, 'v0', rule_id, rule_ver, true, true, 1080, 1920, 14, 48, now() + interval '30 days', now() - interval '1 day'),
    (s_a_3, user_a, 'v0', rule_id, rule_ver, true, true, 1080, 1920, 11, 42, now() + interval '30 days', now() - interval '3 days'),
    (s_a_4, user_a, 'v0', rule_id, rule_ver, true, true, 1080, 1920, 15, 50, now() + interval '30 days', now() - interval '5 days');

  INSERT INTO public.detections (
    scan_id, model_label, app_class, score, source, box_x1, box_y1, box_x2, box_y2, condition, eligibility, quantity, created_at
  ) VALUES
    -- Scan 1 detections
    (s_a_1, 'plastic', 'plastic', 0.94, 'detector', 0.12, 0.15, 0.45, 0.65, 'clean_dry', 'eligible', 1, now() - interval '2 hours'),
    (s_a_1, 'paper', 'paper', 0.88, 'detector', 0.50, 0.20, 0.88, 0.70, 'clean_dry', 'eligible', 1, now() - interval '2 hours'),
    (s_a_1, 'paper', 'paper', 0.85, 'detector', 0.20, 0.70, 0.60, 0.90, 'clean_dry', 'eligible', 1, now() - interval '2 hours'),
    -- Scan 2 detections
    (s_a_2, 'metal', 'metal', 0.91, 'detector', 0.10, 0.15, 0.48, 0.58, 'clean_dry', 'eligible', 1, now() - interval '1 day'),
    (s_a_2, 'glass', 'glass', 0.87, 'detector', 0.52, 0.18, 0.85, 0.65, 'clean_dry', 'eligible', 1, now() - interval '1 day'),
    -- Scan 3 detections
    (s_a_3, 'plastic', 'plastic', 0.96, 'detector', 0.15, 0.10, 0.50, 0.55, 'clean_dry', 'eligible', 1, now() - interval '3 days'),
    (s_a_3, 'paper', 'paper', 0.89, 'detector', 0.55, 0.12, 0.90, 0.60, 'clean_dry', 'eligible', 1, now() - interval '3 days'),
    (s_a_3, 'paper', 'paper', 0.82, 'detector', 0.25, 0.60, 0.75, 0.92, 'clean_dry', 'eligible', 1, now() - interval '3 days'),
    -- Scan 4 detections
    (s_a_4, 'metal', 'metal', 0.93, 'detector', 0.20, 0.25, 0.70, 0.75, 'clean_dry', 'eligible', 1, now() - interval '5 days');

  -- 4b. Seed Scans & Detections for Wei Jie
  INSERT INTO public.scans (
    id, user_id, model_version, rule_set_id, rule_set_version,
    image_storage_consent, training_opt_in, image_width, image_height,
    preprocess_ms, inference_ms, retention_date, created_at
  ) VALUES
    (s_b_1, user_b, 'v0', rule_id, rule_ver, true, true, 1080, 1920, 13, 46, now() + interval '30 days', now() - interval '1 hour'),
    (s_b_2, user_b, 'v0', rule_id, rule_ver, true, true, 1080, 1920, 15, 49, now() + interval '30 days', now() - interval '1 day'),
    (s_b_3, user_b, 'v0', rule_id, rule_ver, true, true, 1080, 1920, 12, 44, now() + interval '30 days', now() - interval '4 days');

  INSERT INTO public.detections (
    scan_id, model_label, app_class, score, source, box_x1, box_y1, box_x2, box_y2, condition, eligibility, quantity, created_at
  ) VALUES
    (s_b_1, 'plastic', 'plastic', 0.95, 'detector', 0.15, 0.20, 0.50, 0.65, 'clean_dry', 'eligible', 1, now() - interval '1 hour'),
    (s_b_1, 'metal', 'metal', 0.89, 'detector', 0.55, 0.22, 0.88, 0.68, 'clean_dry', 'eligible', 1, now() - interval '1 hour'),
    (s_b_2, 'paper', 'paper', 0.92, 'detector', 0.18, 0.18, 0.75, 0.80, 'clean_dry', 'eligible', 1, now() - interval '1 day'),
    (s_b_3, 'glass', 'glass', 0.86, 'detector', 0.22, 0.25, 0.65, 0.72, 'clean_dry', 'eligible', 1, now() - interval '4 days');

  -- =========================================================================
  -- GROUP A: Aisyah is Requester ('My Requests' tab)
  -- =========================================================================

  -- A.1 Pending (Active: Waiting for collector)
  INSERT INTO public.pickup_requests_public (
    id, requester_id, collector_id, status, district_id, rule_set_id, rule_set_version,
    material_summary, pickup_window_start, pickup_window_end, approximate_location, created_at, updated_at
  ) VALUES (
    r_a_pending, user_a, null, 'pending', dist_kinta, rule_id, rule_ver,
    '[{"class": "paper", "quantity": 8}]'::jsonb,
    now() - interval '1 hour', now() + interval '7 days',
    extensions.st_setsrid(extensions.st_makepoint(101.0901, 4.5975), 4326),
    now() - interval '1 hour', now() - interval '1 hour'
  );
  INSERT INTO public.pickup_request_private_details (request_id, exact_location, unit_number, street, landmark, pickup_note)
  VALUES (r_a_pending, extensions.st_setsrid(extensions.st_makepoint(101.0901, 4.5975), 4326), '12A', 'Jalan Sultan Azlan Shah', 'Near Ipoh community hall', 'Recyclables bagged near front gate');
  INSERT INTO public.pickup_waste_items (request_id, app_class, requester_quantity, preparation_state)
  VALUES (r_a_pending, 'paper', 8, 'clean_dry');

  -- A.2 Accepted (Active: assigned to Wei Jie)
  INSERT INTO public.pickup_requests_public (
    id, requester_id, collector_id, status, district_id, rule_set_id, rule_set_version,
    material_summary, pickup_window_start, pickup_window_end, approximate_location, claimed_at, created_at, updated_at
  ) VALUES (
    r_a_accepted, user_a, user_b, 'accepted', dist_kampar, rule_id, rule_ver,
    '[{"class": "plastic", "quantity": 8}, {"class": "metal", "quantity": 4}]'::jsonb,
    now() - interval '1 hour', now() + interval '7 days',
    extensions.st_setsrid(extensions.st_makepoint(101.1444, 4.3167), 4326),
    now() - interval '45 minutes', now() - interval '2 hours', now() - interval '45 minutes'
  );
  INSERT INTO public.pickup_request_private_details (request_id, exact_location, unit_number, street, landmark, access_instructions)
  VALUES (r_a_accepted, extensions.st_setsrid(extensions.st_makepoint(101.1444, 4.3167), 4326), '28', 'Jalan Universiti, Bandar Barat', 'Opposite campus main gate', 'Call intercom when arrived');
  INSERT INTO public.pickup_waste_items (request_id, app_class, requester_quantity, preparation_state)
  VALUES (r_a_accepted, 'plastic', 8, 'clean_dry'), (r_a_accepted, 'metal', 4, 'clean_dry');

  -- A.3 In Progress (Active: Collector Wei Jie on the way)
  INSERT INTO public.pickup_requests_public (
    id, requester_id, collector_id, status, district_id, rule_set_id, rule_set_version,
    material_summary, pickup_window_start, pickup_window_end, approximate_location, claimed_at, created_at, updated_at
  ) VALUES (
    r_a_in_prog, user_a, user_b, 'in_progress', dist_manjung, rule_id, rule_ver,
    '[{"class": "glass", "quantity": 2}, {"class": "paper", "quantity": 6}]'::jsonb,
    now() - interval '2 hours', now() + interval '7 days',
    extensions.st_setsrid(extensions.st_makepoint(100.6631, 4.2045), 4326),
    now() - interval '1 hour', now() - interval '3 hours', now() - interval '30 minutes'
  );
  INSERT INTO public.pickup_request_private_details (request_id, exact_location, unit_number, street, landmark)
  VALUES (r_a_in_prog, extensions.st_setsrid(extensions.st_makepoint(100.6631, 4.2045), 4326), '15', 'Jalan Lumut, Seri Manjung', 'Near waterfront park');
  INSERT INTO public.pickup_waste_items (request_id, app_class, requester_quantity, preparation_state)
  VALUES (r_a_in_prog, 'paper', 6, 'clean_dry'), (r_a_in_prog, 'glass', 2, 'clean_dry');

  -- A.4 Awaiting Confirmation (Active: Collector Wei Jie submitted proof photo)
  INSERT INTO public.pickup_requests_public (
    id, requester_id, collector_id, status, district_id, rule_set_id, rule_set_version,
    material_summary, pickup_window_start, pickup_window_end, approximate_location, claimed_at, created_at, updated_at
  ) VALUES (
    r_a_review, user_a, user_b, 'awaiting_confirmation', dist_batang, rule_id, rule_ver,
    '[{"class": "paper", "quantity": 12}, {"class": "plastic", "quantity": 5}]'::jsonb,
    now() - interval '3 hours', now() + interval '7 days',
    extensions.st_setsrid(extensions.st_makepoint(101.2584, 4.1322), 4326),
    now() - interval '2 hours', now() - interval '4 hours', now() - interval '15 minutes'
  );
  INSERT INTO public.pickup_request_private_details (request_id, exact_location, unit_number, street, landmark)
  VALUES (r_a_review, extensions.st_setsrid(extensions.st_makepoint(101.2584, 4.1322), 4326), '87', '25 Persiaran Perdana 1', 'Corner lot house');
  INSERT INTO public.pickup_waste_items (request_id, app_class, requester_quantity, preparation_state)
  VALUES (r_a_review, 'paper', 12, 'clean_dry'), (r_a_review, 'plastic', 5, 'clean_dry');
  INSERT INTO public.pickup_proofs (request_id, uploaded_by, storage_path, captured_at)
  VALUES (r_a_review, user_b, format('%s/%s/proof.jpg', user_b, r_a_review), now() - interval '15 minutes');

  -- A.5 Completed (Completed: Picked up, rated 5 stars)
  INSERT INTO public.pickup_requests_public (
    id, requester_id, collector_id, status, district_id, rule_set_id, rule_set_version,
    material_summary, pickup_window_start, pickup_window_end, approximate_location, claimed_at, created_at, updated_at
  ) VALUES (
    r_a_completed, user_a, user_b, 'completed', dist_kk, rule_id, rule_ver,
    '[{"class": "metal", "quantity": 10}, {"class": "paper", "quantity": 15}]'::jsonb,
    now() - interval '1 day', now() - interval '1 hour',
    extensions.st_setsrid(extensions.st_makepoint(100.9419, 4.7735), 4326),
    now() - interval '1 day', now() - interval '2 days', now() - interval '2 hours'
  );
  INSERT INTO public.pickup_request_private_details (request_id, exact_location, unit_number, street, landmark)
  VALUES (r_a_completed, extensions.st_setsrid(extensions.st_makepoint(100.9419, 4.7735), 4326), '5', 'Jalan Kangsar, Bandar Diraja', 'Near clock tower');
  INSERT INTO public.pickup_waste_items (request_id, app_class, requester_quantity, collector_quantity, preparation_state)
  VALUES (r_a_completed, 'metal', 10, 10, 'clean_dry'), (r_a_completed, 'paper', 15, 15, 'clean_dry');
  INSERT INTO public.pickup_proofs (request_id, uploaded_by, storage_path, captured_at)
  VALUES (r_a_completed, user_b, format('%s/%s/proof.jpg', user_b, r_a_completed), now() - interval '2 hours');
  INSERT INTO public.pickup_ratings (request_id, requester_id, collector_id, rating, feedback_note)
  VALUES (r_a_completed, user_a, user_b, 5, 'Punctual and very polite collector!');

  -- A.6 Disputed (Completed: Issue reported)
  INSERT INTO public.pickup_requests_public (
    id, requester_id, collector_id, status, district_id, rule_set_id, rule_set_version,
    material_summary, pickup_window_start, pickup_window_end, approximate_location, claimed_at, created_at, updated_at
  ) VALUES (
    r_a_disputed, user_a, user_b, 'disputed', dist_larut, rule_id, rule_ver,
    '[{"class": "glass", "quantity": 6}]'::jsonb,
    now() - interval '5 hours', now() + interval '1 day',
    extensions.st_setsrid(extensions.st_makepoint(100.7410, 4.8520), 4326),
    now() - interval '4 hours', now() - interval '6 hours', now() - interval '1 hour'
  );
  INSERT INTO public.pickup_request_private_details (request_id, exact_location, unit_number, street, landmark)
  VALUES (r_a_disputed, extensions.st_setsrid(extensions.st_makepoint(100.7410, 4.8520), 4326), '42', 'Jalan Pasar, Taiping', 'Beside fresh market');
  INSERT INTO public.pickup_waste_items (request_id, app_class, requester_quantity, preparation_state)
  VALUES (r_a_disputed, 'glass', 6, 'clean_dry');
  INSERT INTO public.pickup_proofs (request_id, uploaded_by, storage_path, captured_at)
  VALUES (r_a_disputed, user_b, format('%s/%s/proof.jpg', user_b, r_a_disputed), now() - interval '1 hour');
  INSERT INTO public.disputes (request_id, raised_by, reason)
  VALUES (r_a_disputed, user_a, 'Recyclables were only partially collected; glass crate was left behind.');

  -- A.7 Cancelled (Completed: Cancelled request)
  INSERT INTO public.pickup_requests_public (
    id, requester_id, collector_id, status, district_id, rule_set_id, rule_set_version,
    material_summary, pickup_window_start, pickup_window_end, approximate_location, created_at, updated_at
  ) VALUES (
    r_a_cancelled, user_a, null, 'cancelled', dist_hilir, rule_id, rule_ver,
    '[{"class": "plastic", "quantity": 2}]'::jsonb,
    now() - interval '2 days', now() - interval '1 day',
    extensions.st_setsrid(extensions.st_makepoint(101.0217, 4.0259), 4326),
    now() - interval '2 days', now() - interval '1 day'
  );
  INSERT INTO public.pickup_request_private_details (request_id, exact_location, unit_number, street, landmark)
  VALUES (r_a_cancelled, extensions.st_setsrid(extensions.st_makepoint(101.0217, 4.0259), 4326), '9', 'Jalan Ah Cheong, Teluk Intan', 'Leaning tower vicinity');
  INSERT INTO public.pickup_waste_items (request_id, app_class, requester_quantity, preparation_state)
  VALUES (r_a_cancelled, 'plastic', 2, 'clean_dry');

  -- =========================================================================
  -- GROUP B: Aisyah is Collector ('Claimed Tasks' tab, requested by Wei Jie)
  -- =========================================================================

  -- B.1 Claimed / Accepted (Aisyah claimed, ready to start)
  INSERT INTO public.pickup_requests_public (
    id, requester_id, collector_id, status, district_id, rule_set_id, rule_set_version,
    material_summary, pickup_window_start, pickup_window_end, approximate_location, claimed_at, created_at, updated_at
  ) VALUES (
    r_b_accepted, user_b, user_a, 'accepted', dist_kinta, rule_id, rule_ver,
    '[{"class": "metal", "quantity": 3}, {"class": "paper", "quantity": 7}]'::jsonb,
    now() - interval '30 minutes', now() + interval '7 days',
    extensions.st_setsrid(extensions.st_makepoint(101.1180, 4.6120), 4326),
    now() - interval '30 minutes', now() - interval '2 hours', now() - interval '30 minutes'
  );
  INSERT INTO public.pickup_request_private_details (request_id, exact_location, unit_number, street, landmark)
  VALUES (r_b_accepted, extensions.st_setsrid(extensions.st_makepoint(101.1180, 4.6120), 4326), '3', 'Jalan Medan Ipoh 6', 'Behind shopping centre');
  INSERT INTO public.pickup_waste_items (request_id, app_class, requester_quantity, preparation_state)
  VALUES (r_b_accepted, 'metal', 3, 'clean_dry'), (r_b_accepted, 'paper', 7, 'clean_dry');

  -- B.2 In Progress (Aisyah currently on the route)
  INSERT INTO public.pickup_requests_public (
    id, requester_id, collector_id, status, district_id, rule_set_id, rule_set_version,
    material_summary, pickup_window_start, pickup_window_end, approximate_location, claimed_at, created_at, updated_at
  ) VALUES (
    r_b_in_prog, user_b, user_a, 'in_progress', dist_kampar, rule_id, rule_ver,
    '[{"class": "plastic", "quantity": 10}, {"class": "paper", "quantity": 8}]'::jsonb,
    now() - interval '1 hour', now() + interval '7 days',
    extensions.st_setsrid(extensions.st_makepoint(101.1500, 4.3200), 4326),
    now() - interval '1 hour', now() - interval '3 hours', now() - interval '20 minutes'
  );
  INSERT INTO public.pickup_request_private_details (request_id, exact_location, unit_number, street, landmark)
  VALUES (r_b_in_prog, extensions.st_setsrid(extensions.st_makepoint(101.1500, 4.3200), 4326), '18', 'Jalan Kolej, Kampar', 'Near sports complex');
  INSERT INTO public.pickup_waste_items (request_id, app_class, requester_quantity, preparation_state)
  VALUES (r_b_in_prog, 'plastic', 10, 'clean_dry'), (r_b_in_prog, 'paper', 8, 'clean_dry');

  -- B.3 Review (Aisyah submitted proof to Wei Jie)
  INSERT INTO public.pickup_requests_public (
    id, requester_id, collector_id, status, district_id, rule_set_id, rule_set_version,
    material_summary, pickup_window_start, pickup_window_end, approximate_location, claimed_at, created_at, updated_at
  ) VALUES (
    r_b_review, user_b, user_a, 'awaiting_confirmation', dist_manjung, rule_id, rule_ver,
    '[{"class": "glass", "quantity": 4}, {"class": "paper", "quantity": 5}]'::jsonb,
    now() - interval '2 hours', now() + interval '7 days',
    extensions.st_setsrid(extensions.st_makepoint(100.6900, 4.2150), 4326),
    now() - interval '2 hours', now() - interval '4 hours', now() - interval '10 minutes'
  );
  INSERT INTO public.pickup_request_private_details (request_id, exact_location, unit_number, street, landmark)
  VALUES (r_b_review, extensions.st_setsrid(extensions.st_makepoint(100.6900, 4.2150), 4326), '22', 'Jalan Teluk Muroh, Sitiawan', 'Near roundabout');
  INSERT INTO public.pickup_waste_items (request_id, app_class, requester_quantity, preparation_state)
  VALUES (r_b_review, 'glass', 4, 'clean_dry'), (r_b_review, 'paper', 5, 'clean_dry');
  INSERT INTO public.pickup_proofs (request_id, uploaded_by, storage_path, captured_at)
  VALUES (r_b_review, user_a, format('%s/%s/proof.jpg', user_a, r_b_review), now() - interval '10 minutes');

  -- B.4 Completed (Aisyah finished collection, rated 5 stars by Wei Jie)
  INSERT INTO public.pickup_requests_public (
    id, requester_id, collector_id, status, district_id, rule_set_id, rule_set_version,
    material_summary, pickup_window_start, pickup_window_end, approximate_location, claimed_at, created_at, updated_at
  ) VALUES (
    r_b_completed, user_b, user_a, 'completed', dist_batang, rule_id, rule_ver,
    '[{"class": "paper", "quantity": 25}]'::jsonb,
    now() - interval '1 day', now() - interval '2 hours',
    extensions.st_setsrid(extensions.st_makepoint(101.2600, 4.1800), 4326),
    now() - interval '1 day', now() - interval '2 days', now() - interval '3 hours'
  );
  INSERT INTO public.pickup_request_private_details (request_id, exact_location, unit_number, street, landmark)
  VALUES (r_b_completed, extensions.st_setsrid(extensions.st_makepoint(101.2600, 4.1800), 4326), '11', 'Jalan Tapah Road, Tapah', 'Shop lot ground floor');
  INSERT INTO public.pickup_waste_items (request_id, app_class, requester_quantity, collector_quantity, preparation_state)
  VALUES (r_b_completed, 'paper', 25, 25, 'clean_dry');
  INSERT INTO public.pickup_proofs (request_id, uploaded_by, storage_path, captured_at)
  VALUES (r_b_completed, user_a, format('%s/%s/proof.jpg', user_a, r_b_completed), now() - interval '3 hours');
  INSERT INTO public.pickup_ratings (request_id, requester_id, collector_id, rating, feedback_note)
  VALUES (r_b_completed, user_b, user_a, 5, 'Super fast collection, thank you!');

  -- B.5 Disputed (Aisyah task disputed by Wei Jie)
  INSERT INTO public.pickup_requests_public (
    id, requester_id, collector_id, status, district_id, rule_set_id, rule_set_version,
    material_summary, pickup_window_start, pickup_window_end, approximate_location, claimed_at, created_at, updated_at
  ) VALUES (
    r_b_disputed, user_b, user_a, 'disputed', dist_kerian, rule_id, rule_ver,
    '[{"class": "metal", "quantity": 5}, {"class": "plastic", "quantity": 6}]'::jsonb,
    now() - interval '6 hours', now() + interval '1 day',
    extensions.st_setsrid(extensions.st_makepoint(100.4900, 5.1200), 4326),
    now() - interval '5 hours', now() - interval '7 hours', now() - interval '2 hours'
  );
  INSERT INTO public.pickup_request_private_details (request_id, exact_location, unit_number, street, landmark)
  VALUES (r_b_disputed, extensions.st_setsrid(extensions.st_makepoint(100.4900, 5.1200), 4326), '7', 'Jalan Parit Buntar, Parit Buntar', 'Near old bridge');
  INSERT INTO public.pickup_waste_items (request_id, app_class, requester_quantity, preparation_state)
  VALUES (r_b_disputed, 'metal', 5, 'clean_dry'), (r_b_disputed, 'plastic', 6, 'clean_dry');
  INSERT INTO public.pickup_proofs (request_id, uploaded_by, storage_path, captured_at)
  VALUES (r_b_disputed, user_a, format('%s/%s/proof.jpg', user_a, r_b_disputed), now() - interval '2 hours');
  INSERT INTO public.disputes (request_id, raised_by, reason)
  VALUES (r_b_disputed, user_b, 'Collector reported unable to locate the gate entrance.');

  -- =========================================================================
  -- GROUP C: Open Marketplace Listings (For 'Collect' Map Screen)
  -- =========================================================================

  -- C.1 Open Listing in Kinta / Batu Gajah
  INSERT INTO public.pickup_requests_public (
    id, requester_id, collector_id, status, district_id, rule_set_id, rule_set_version,
    material_summary, pickup_window_start, pickup_window_end, approximate_location, created_at, updated_at
  ) VALUES (
    m_open_1, residents[1], null, 'pending', dist_kinta, rule_id, rule_ver,
    '[{"class": "plastic", "quantity": 10}, {"class": "metal", "quantity": 4}]'::jsonb,
    now() + interval '1 hour', now() + interval '14 days',
    extensions.st_setsrid(extensions.st_makepoint(101.0345, 4.4682), 4326),
    now() - interval '30 minutes', now() - interval '30 minutes'
  );
  INSERT INTO public.pickup_request_private_details (request_id, exact_location, unit_number, street, landmark)
  VALUES (m_open_1, extensions.st_setsrid(extensions.st_makepoint(101.0345, 4.4682), 4326), '14', 'Jalan Batu Gajah, Pusing', 'Near petrol kiosk');
  INSERT INTO public.pickup_waste_items (request_id, app_class, requester_quantity, preparation_state)
  VALUES (m_open_1, 'plastic', 10, 'clean_dry'), (m_open_1, 'metal', 4, 'clean_dry');

  -- C.2 Open Listing in Kuala Kangsar / Sungai Siput
  INSERT INTO public.pickup_requests_public (
    id, requester_id, collector_id, status, district_id, rule_set_id, rule_set_version,
    material_summary, pickup_window_start, pickup_window_end, approximate_location, created_at, updated_at
  ) VALUES (
    m_open_2, residents[2], null, 'pending', dist_kk, rule_id, rule_ver,
    '[{"class": "paper", "quantity": 8}]'::jsonb,
    now() + interval '2 hours', now() + interval '14 days',
    extensions.st_setsrid(extensions.st_makepoint(101.0722, 4.8188), 4326),
    now() - interval '1 hour', now() - interval '1 hour'
  );
  INSERT INTO public.pickup_request_private_details (request_id, exact_location, unit_number, street, landmark)
  VALUES (m_open_2, extensions.st_setsrid(extensions.st_makepoint(101.0722, 4.8188), 4326), '55', 'Jalan Besar, Sungai Siput', 'Near wet market');
  INSERT INTO public.pickup_waste_items (request_id, app_class, requester_quantity, preparation_state)
  VALUES (m_open_2, 'paper', 8, 'clean_dry');

  -- C.3 Open Listing in Hulu Perak / Gerik
  INSERT INTO public.pickup_requests_public (
    id, requester_id, collector_id, status, district_id, rule_set_id, rule_set_version,
    material_summary, pickup_window_start, pickup_window_end, approximate_location, created_at, updated_at
  ) VALUES (
    m_open_3, residents[3], null, 'pending', dist_hulu, rule_id, rule_ver,
    '[{"class": "paper", "quantity": 12}, {"class": "glass", "quantity": 6}]'::jsonb,
    now() + interval '3 hours', now() + interval '14 days',
    extensions.st_setsrid(extensions.st_makepoint(101.1290, 5.4260), 4326),
    now() - interval '2 hours', now() - interval '2 hours'
  );
  INSERT INTO public.pickup_request_private_details (request_id, exact_location, unit_number, street, landmark)
  VALUES (m_open_3, extensions.st_setsrid(extensions.st_makepoint(101.1290, 5.4260), 4326), '101', 'Jalan Takari, Gerik', 'Near town square');
  INSERT INTO public.pickup_waste_items (request_id, app_class, requester_quantity, preparation_state)
  VALUES (m_open_3, 'paper', 12, 'clean_dry'), (m_open_3, 'glass', 6, 'clean_dry');

  -- C.4 Open Listing in Bagan Datuk
  INSERT INTO public.pickup_requests_public (
    id, requester_id, collector_id, status, district_id, rule_set_id, rule_set_version,
    material_summary, pickup_window_start, pickup_window_end, approximate_location, created_at, updated_at
  ) VALUES (
    m_open_4, residents[4], null, 'pending', dist_bagan, rule_id, rule_ver,
    '[{"class": "plastic", "quantity": 15}]'::jsonb,
    now() + interval '4 hours', now() + interval '14 days',
    extensions.st_setsrid(extensions.st_makepoint(100.7845, 3.9912), 4326),
    now() - interval '3 hours', now() - interval '3 hours'
  );
  INSERT INTO public.pickup_request_private_details (request_id, exact_location, unit_number, street, landmark)
  VALUES (m_open_4, extensions.st_setsrid(extensions.st_makepoint(100.7845, 3.9912), 4326), '8', 'Jalan Bagan Pasir, Bagan Datuk', 'Seafood village entry');
  INSERT INTO public.pickup_waste_items (request_id, app_class, requester_quantity, preparation_state)
  VALUES (m_open_4, 'plastic', 15, 'clean_dry');

  -- Times of the finished steps, taken from the proof photo.
  UPDATE public.pickup_requests_public r
     SET submitted_at = p.captured_at,
         confirmation_deadline = p.captured_at + interval '48 hours',
         completed_at = CASE WHEN r.status = 'completed' THEN p.captured_at + interval '1 hour' END
    FROM public.pickup_proofs p
   WHERE p.request_id = r.id AND p.uploaded_by IN (user_a, user_b);

  -- Everyone else sees the grid-snapped spot, as with a request made in the app.
  UPDATE public.pickup_requests_public
     SET approximate_location = extensions.st_snaptogrid(approximate_location, 0.01)
   WHERE requester_id = ANY (residents || user_a || user_b) AND id::text ~ '^[abc]0000000-';

  -- Pickup times as the app offers them: three hours, Malaysian morning or afternoon. Open and active pickups get a day
  -- one week ahead so the scheduled jobs leave them alone; finished ones took place yesterday afternoon.
  UPDATE public.pickup_requests_public r
     SET pickup_window_start = w.start_at, pickup_window_end = w.start_at + interval '3 hours'
    FROM (SELECT id, (date_trunc('day', now() AT TIME ZONE 'Asia/Kuala_Lumpur')
                      + CASE WHEN status IN ('pending', 'accepted', 'in_progress') THEN interval '7 days 9 hours'
                             ELSE interval '-11 hours' END) AT TIME ZONE 'Asia/Kuala_Lumpur' AS start_at
            FROM public.pickup_requests_public
           WHERE requester_id = ANY (residents || user_a || user_b) AND id::text ~ '^[abc]0000000-') w
   WHERE r.id = w.id;

  PERFORM public.refresh_collector_rating(user_a);
  PERFORM public.refresh_collector_rating(user_b);
END $$;
