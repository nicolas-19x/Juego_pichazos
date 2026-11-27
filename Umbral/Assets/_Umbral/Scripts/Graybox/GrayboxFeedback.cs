using System.Collections.Generic;
using Umbral.Combat;
using UnityEngine;

namespace Umbral.Graybox
{
    /// <summary>
    /// Respuesta audiovisual mínima del graybox: chispas de impacto por resultado y sonidos procedurales
    /// (sin assets externos). Todo se dispara desde el evento común HitResolved, como pide el brief.
    /// </summary>
    public sealed class GrayboxFeedback
    {
        private sealed class Spark
        {
            public Transform T;
            public Material M;
            public Color Color;
            public float Life;
            public float MaxLife;
            public float Size;
        }

        private readonly Transform _root;
        private readonly List<Spark> _sparks = new List<Spark>();
        private readonly AudioSource _audio;
        private readonly Dictionary<string, AudioClip> _clips = new Dictionary<string, AudioClip>();

        public float Volume = 0.6f;

        public GrayboxFeedback(Transform root, GameObject audioHost)
        {
            _root = root;
            _audio = audioHost.AddComponent<AudioSource>();
            _audio.playOnAwake = false;
            _audio.spatialBlend = 0f;

            _clips["leve"] = MakeHit(0.07f, 900f, 0.55f);
            _clips["media"] = MakeHit(0.10f, 600f, 0.7f);
            _clips["fuerte"] = MakeHit(0.16f, 320f, 0.9f);
            _clips["definitiva"] = MakeHit(0.35f, 140f, 1f);
            _clips["bloqueo"] = MakeTone(0.06f, 1800f, 0.35f, noise: 0.4f);
            _clips["contra"] = MakeTone(0.25f, 1320f, 0.5f, noise: 0f, harmonic: 1980f);
            _clips["quiebre"] = MakeHit(0.22f, 220f, 0.9f, crunch: true);
            _clips["armadura"] = MakeTone(0.12f, 260f, 0.6f, noise: 0.2f);
            _clips["accion"] = MakeWhoosh(0.09f, 0.18f);
            _clips["resonancia"] = MakeSweep(0.6f, 200f, 900f, 0.45f);
            _clips["ronda"] = MakeTone(0.4f, 660f, 0.4f, noise: 0f, harmonic: 990f);
        }

        public void Handle(in CombatEvent e)
        {
            switch (e.Type)
            {
                case CombatEventType.HitResolved:
                    OnHit(e);
                    break;
                case CombatEventType.ActionStarted:
                    Play("accion", 0.5f, Random.Range(0.9f, 1.15f));
                    break;
                case CombatEventType.ResonanceStarted:
                    Play("resonancia", 0.8f, 1f);
                    SpawnSpark(ToUnity(e.Point), new Color(1f, 0.8f, 0.3f, 0.5f), 2.6f, 0.45f);
                    break;
                case CombatEventType.Liberation:
                    Play("resonancia", 0.7f, 1.5f);
                    SpawnSpark(ToUnity(e.Point), new Color(0.6f, 1f, 1f, 0.5f), 3.2f, 0.35f);
                    break;
                case CombatEventType.ProjectileClash:
                    Play("bloqueo", 0.8f, 0.7f);
                    SpawnSpark(ToUnity(e.Point), new Color(1f, 1f, 1f, 0.7f), 1.2f, 0.2f);
                    break;
                case CombatEventType.GuardBroken:
                    Play("quiebre", 0.9f, 1f);
                    break;
                case CombatEventType.FightStarted:
                case CombatEventType.RoundEnded:
                    Play("ronda", 0.7f, 1f);
                    break;
            }
        }

        private void OnHit(in CombatEvent e)
        {
            var p = e.Point;
            var point = new Vector3(p.X, p.Y, p.Z);
            switch (e.Outcome)
            {
                case HitOutcome.Hit:
                {
                    string key = e.Intensity == HitIntensity.Definitiva ? "definitiva"
                        : e.Intensity == HitIntensity.Fuerte ? "fuerte"
                        : e.Intensity == HitIntensity.Media ? "media" : "leve";
                    Play(key, 1f, Random.Range(0.95f, 1.05f));
                    float size = 0.5f + 0.25f * (int)e.Intensity;
                    SpawnSpark(point, new Color(1f, 0.75f, 0.3f, 0.85f), size, 0.12f + 0.04f * (int)e.Intensity);
                    break;
                }
                case HitOutcome.Blocked:
                    Play("bloqueo", 0.9f, Random.Range(0.95f, 1.1f));
                    SpawnSpark(point, new Color(0.3f, 0.9f, 1f, 0.7f), 0.45f, 0.1f);
                    break;
                case HitOutcome.Parried:
                    Play("contra", 1f, 1f);
                    SpawnSpark(point, new Color(1f, 0.95f, 0.4f, 0.9f), 1.2f, 0.25f);
                    break;
                case HitOutcome.Armored:
                    Play("armadura", 0.9f, 1f);
                    SpawnSpark(point, new Color(1f, 0.7f, 0.1f, 0.7f), 0.7f, 0.12f);
                    break;
                case HitOutcome.GuardBreak:
                    SpawnSpark(point, new Color(1f, 0.2f, 0.9f, 0.85f), 1.3f, 0.25f);
                    break;
                case HitOutcome.Dodged:
                    SpawnSpark(point, new Color(0.8f, 0.8f, 0.8f, 0.25f), 0.35f, 0.1f);
                    break;
            }
        }

        public void Update(float dt)
        {
            for (int i = _sparks.Count - 1; i >= 0; i--)
            {
                var s = _sparks[i];
                s.Life -= dt;
                float t = 1f - Mathf.Clamp01(s.Life / s.MaxLife);
                s.T.localScale = Vector3.one * s.Size * (0.4f + 0.8f * t);
                var c = s.Color;
                c.a *= 1f - t;
                s.M.color = c;
                if (s.Life <= 0f)
                {
                    Object.Destroy(s.T.gameObject);
                    _sparks.RemoveAt(i);
                }
            }
        }

        private static Vector3 ToUnity(Vec3 v) => new Vector3(v.X, v.Y, v.Z);

        private void SpawnSpark(Vector3 position, Color color, float size, float life)
        {
            var go = GrayboxVisuals.TransparentPrimitive(PrimitiveType.Sphere, "Chispa", _root, color);
            go.transform.position = position;
            _sparks.Add(new Spark
            {
                T = go.transform, M = go.GetComponent<Renderer>().material, Color = color,
                Life = life, MaxLife = life, Size = size,
            });
        }

        private void Play(string key, float volume, float pitch)
        {
            if (!_clips.TryGetValue(key, out var clip) || clip == null) return;
            _audio.pitch = pitch;
            _audio.PlayOneShot(clip, volume * Volume);
        }

        // ------------------------------------------------------------------ Síntesis procedural (placeholders con licencia propia)

        private const int Rate = 44100;

        private static AudioClip Build(string name, float seconds, System.Func<float, float, float> sample)
        {
            int n = Mathf.Max(1, (int)(seconds * Rate));
            var data = new float[n];
            for (int i = 0; i < n; i++)
            {
                float t = (float)i / Rate;
                float env = 1f - (float)i / n;
                data[i] = Mathf.Clamp(sample(t, env), -1f, 1f);
            }
            var clip = AudioClip.Create(name, n, 1, Rate, false);
            clip.SetData(data, 0);
            return clip;
        }

        private static AudioClip MakeHit(float seconds, float freq, float gain, bool crunch = false)
        {
            var rng = new System.Random(SeedFor(freq));
            return Build("hit", seconds, (t, env) =>
            {
                float noise = (float)(rng.NextDouble() * 2 - 1);
                float body = Mathf.Sin(2f * Mathf.PI * freq * t * (1f - 0.5f * t / seconds));
                float s = (noise * 0.6f + body * 0.7f) * env * env;
                if (crunch) s = Mathf.Sign(s) * Mathf.Pow(Mathf.Abs(s), 0.5f) * 0.8f;
                return s * gain;
            });
        }

        private static AudioClip MakeTone(float seconds, float freq, float gain, float noise, float harmonic = 0f)
        {
            var rng = new System.Random(SeedFor(freq));
            return Build("tone", seconds, (t, env) =>
            {
                float s = Mathf.Sin(2f * Mathf.PI * freq * t);
                if (harmonic > 0f) s = s * 0.6f + Mathf.Sin(2f * Mathf.PI * harmonic * t) * 0.4f;
                s += (float)(rng.NextDouble() * 2 - 1) * noise;
                return s * env * gain;
            });
        }

        private static AudioClip MakeWhoosh(float seconds, float gain)
        {
            var rng = new System.Random(7);
            float last = 0f;
            return Build("whoosh", seconds, (t, env) =>
            {
                float n = (float)(rng.NextDouble() * 2 - 1);
                last = Mathf.Lerp(last, n, 0.15f); // ruido filtrado
                return last * Mathf.Sin(Mathf.PI * (1f - env)) * gain * 3f;
            });
        }

        private static AudioClip MakeSweep(float seconds, float from, float to, float gain)
        {
            float phase = 0f;
            return Build("sweep", seconds, (t, env) =>
            {
                float f = Mathf.Lerp(from, to, t / seconds);
                phase += 2f * Mathf.PI * f / Rate;
                return Mathf.Sin(phase) * Mathf.Sin(Mathf.PI * (1f - env)) * gain;
            });
        }

        private static int SeedFor(float f) => (int)(f * 10f);
    }
}
