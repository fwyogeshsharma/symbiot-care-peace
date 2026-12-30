-- Demo data for the listed accounts. Run once in the Supabase SQL Editor (safe to re-run).
-- It REPLACES the last 30 days of sleep, toilet, steps and movement readings for these
-- people, except rows that came from a phone health sync (devices.health_source set).
BEGIN;

CREATE TEMP TABLE demo_emails (email text) ON COMMIT DROP;
INSERT INTO demo_emails VALUES
  ('dharris@gmail.com'), ('lindamelon64@gmail.com'), ('williammelon93@gmail.com'),
  ('smartins@gmail.com'), ('gfrench@gmail.com');

-- Phone numbers as +1-XXX-YYY-ZZZZ, and the missing second address line.
UPDATE public.profiles p
SET phone = regexp_replace(right(regexp_replace(p.phone, '\D', '', 'g'), 10),
                           '^(\d{3})(\d{3})(\d{4})$', '+1-\1-\2-\3')
WHERE lower(p.email) IN (SELECT email FROM demo_emails)
  AND regexp_replace(p.phone, '\D', '', 'g') ~ '^1?\d{10}$';

UPDATE public.profiles p
SET postal_address = p.postal_address || E'\nColumbia, MD 21046'
WHERE lower(p.email) IN (SELECT email FROM demo_emails)
  AND p.postal_address <> '' AND position(E'\n' IN p.postal_address) = 0;

CREATE TEMP TABLE demo_people ON COMMIT DROP AS
SELECT e.id FROM public.elderly_persons e
JOIN public.profiles p ON p.id = e.user_id
WHERE lower(p.email) IN (SELECT email FROM demo_emails);

-- One device of each kind per person, created only if missing.
INSERT INTO public.devices (elderly_person_id, device_type, device_name, device_id, location, status)
SELECT d.id, k.type, k.name, 'DEMO-' || k.type, k.location, 'active'
FROM demo_people d
CROSS JOIN (VALUES
  ('bed_pad', 'Bed Pad', 'Bedroom'),
  ('toilet_seat', 'Toilet Seat Sensor', 'Bathroom'),
  ('wearable', 'Smart Watch', 'Wrist'),
  ('motion_sensor', 'Motion Sensor', 'Living Room')
) AS k(type, name, location)
WHERE NOT EXISTS (SELECT 1 FROM public.devices x WHERE x.elderly_person_id = d.id AND x.device_type = k.type);

CREATE TEMP TABLE demo_devices ON COMMIT DROP AS
SELECT DISTINCT ON (x.elderly_person_id, x.device_type) x.elderly_person_id, x.device_type, x.id
FROM public.devices x JOIN demo_people d ON d.id = x.elderly_person_id
WHERE x.health_source IS NULL
ORDER BY x.elderly_person_id, x.device_type, x.created_at;

DELETE FROM public.device_data dd
USING public.devices x
WHERE x.id = dd.device_id AND x.health_source IS NULL
  AND dd.elderly_person_id IN (SELECT id FROM demo_people)
  AND dd.recorded_at > now() - interval '31 days'
  AND (dd.data_type IN ('sleep', 'sleep_stage', 'sleep_quality', 'steps', 'movement')
       OR (x.device_type = 'toilet_seat' AND dd.data_type IN ('usage', 'duration')));

-- Local midnight of each of the last 30 days; day_ago 0 is today.
CREATE TEMP TABLE demo_days ON COMMIT DROP AS
SELECT g AS day_ago,
       (date_trunc('day', now() AT TIME ZONE 'America/New_York') - make_interval(days => g))
         AT TIME ZONE 'America/New_York' AS midnight
FROM generate_series(0, 29) g;

-- SLEEP: one night per day, 6.5 to 8.5 hours in bed, 78-92% efficiency.
WITH night AS (
  SELECT v.id AS device_id, v.elderly_person_id,
         y.midnight - interval '2 hours' + random() * interval '1 hour' AS start_at,
         round(390 + random() * 120)::int AS in_bed,
         round(78 + random() * 14)::int AS efficiency,
         0.13 + random() * 0.06 AS deep_share,
         0.17 + random() * 0.05 AS rem_share,
         1 + floor(random() * 3)::int AS wakes
  FROM demo_devices v CROSS JOIN demo_days y
  WHERE v.device_type = 'bed_pad'
), staged AS (
  SELECT *, round(in_bed * (1 - efficiency / 100.0))::int AS awake,
            round(in_bed * deep_share)::int AS deep,
            round(in_bed * rem_share)::int AS rem
  FROM night
)
INSERT INTO public.device_data (device_id, elderly_person_id, data_type, value, unit, recorded_at)
SELECT device_id, elderly_person_id, 'sleep',
       jsonb_build_object(
         'start', start_at, 'duration_minutes', in_bed,
         'sleep_efficiency_percentage', efficiency, 'awakenings_count', wakes,
         'stage_minutes', jsonb_build_object('deep_minutes', deep, 'rem_minutes', rem,
           'light_minutes', in_bed - deep - rem - awake, 'awake_minutes', awake)),
       'minutes', start_at + make_interval(mins => in_bed)
FROM staged
WHERE start_at + make_interval(mins => in_bed) <= now();

-- TOILET: 5 to 7 visits a day, 2 to 7 minutes each.
INSERT INTO public.device_data (device_id, elderly_person_id, data_type, value, unit, recorded_at)
SELECT v.id, v.elderly_person_id, 'usage',
       jsonb_build_object('duration', 2 + floor(random() * 6)::int), 'minutes', t.at
FROM demo_devices v
CROSS JOIN demo_days y
CROSS JOIN (VALUES (2, 0.7), (7, 1.0), (10, 1.0), (13, 1.0), (16, 1.0), (20, 1.0), (22, 0.4)) AS h(hour, chance)
CROSS JOIN LATERAL (SELECT y.midnight + make_interval(hours => h.hour, mins => floor(random() * 60)::int) AS at) t
WHERE v.device_type = 'toilet_seat' AND random() < h.chance AND t.at <= now();

-- MOBILITY with an ANOMALY: normal for four weeks, then a sharp drop over the last 2 days.
INSERT INTO public.device_data (device_id, elderly_person_id, data_type, value, unit, recorded_at)
SELECT v.id, v.elderly_person_id, 'steps',
       jsonb_build_object('count', CASE WHEN y.day_ago < 2 THEN 400 + floor(random() * 300)::int
                                        ELSE 3800 + floor(random() * 1800)::int END),
       'steps', least(y.midnight + interval '21 hours', now())
FROM demo_devices v CROSS JOIN demo_days y
WHERE v.device_type = 'wearable';

INSERT INTO public.device_data (device_id, elderly_person_id, data_type, value, unit, recorded_at)
SELECT v.id, v.elderly_person_id, 'movement',
       jsonb_build_object('location',
         CASE WHEN y.day_ago < 2 THEN 'Bedroom'
              ELSE (ARRAY['Bedroom', 'Kitchen', 'Living Room', 'Bathroom', 'Hallway'])[1 + floor(random() * 5)::int] END),
       '', y.midnight + make_interval(hours => h)
FROM demo_devices v
CROSS JOIN demo_days y
CROSS JOIN generate_series(7, 21) h
WHERE v.device_type = 'motion_sensor' AND y.midnight + make_interval(hours => h) <= now()
  AND (y.day_ago >= 2 OR h % 4 = 3);

DELETE FROM public.alerts
WHERE elderly_person_id IN (SELECT id FROM demo_people) AND title = 'Mobility anomaly detected';
INSERT INTO public.alerts (elderly_person_id, alert_type, severity, title, description, status)
SELECT id, 'inactivity', 'high', 'Mobility anomaly detected',
       'Daily steps fell by more than 80% over the last 2 days, with movement mostly limited to the bedroom.',
       'active'
FROM demo_people;

-- GEOFENCE places, placed around each person's home (Columbia, MD if none is set).
INSERT INTO public.geofence_places
  (elderly_person_id, name, place_type, latitude, longitude, radius_meters, address, color, is_active)
SELECT d.id, g.name, g.type,
       coalesce(home.latitude, 39.2037) + g.dlat,
       coalesce(home.longitude, -76.8610) + g.dlon,
       g.radius, g.address, g.color, true
FROM demo_people d
LEFT JOIN LATERAL (
  SELECT latitude, longitude FROM public.geofence_places
  WHERE elderly_person_id = d.id AND place_type = 'home' LIMIT 1
) home ON true
CROSS JOIN (VALUES
  ('Home', 'home', 0.0, 0.0, 100, 'Columbia, MD 21046', '#3b82f6'),
  ('Doctor''s Clinic', 'hospital', 0.011, 0.008, 120, 'Columbia, MD 21044', '#ef4444'),
  ('Aunt''s Home', 'relative', -0.015, 0.012, 100, 'Ellicott City, MD 21043', '#a855f7'),
  ('Pharmacy', 'other', 0.005, -0.007, 80, 'Columbia, MD 21045', '#f59e0b'),
  ('Community Park', 'park', -0.008, -0.010, 200, 'Columbia, MD 21045', '#22c55e')
) AS g(name, type, dlat, dlon, radius, address, color)
WHERE NOT EXISTS (
  SELECT 1 FROM public.geofence_places x WHERE x.elderly_person_id = d.id AND x.name = g.name);

SELECT count(*) AS people_seeded FROM demo_people;
COMMIT;
