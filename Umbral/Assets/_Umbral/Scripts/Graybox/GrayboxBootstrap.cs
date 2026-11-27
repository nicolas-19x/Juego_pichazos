using System;
using System.Collections.Generic;
using System.IO;
using Umbral.AI;
using Umbral.CameraMath;
using Umbral.Combat;
using UnityEngine;

namespace Umbral.Graybox
{
    /// <summary>
    /// Escena de graybox de la Fase 1. Construye arena, luchadores, cámara y luz por código y ejecuta la
    /// simulación de combate a 60 ticks por segundo. Sirve para la prueba de diversión y la prueba A/B/C de cámara.
    /// Basta con un GameObject vacío con este componente en una escena.
    /// </summary>
    public sealed class GrayboxBootstrap : MonoBehaviour
    {
        [Header("Partida")]
        public bool StartInTraining;
        public bool PlayerTwoIsCpu = true;
        public CpuDifficulty Difficulty = CpuDifficulty.Normal;

        [Header("Cámara inicial")]
        public CameraMode InitialCamera = CameraMode.DioramaEjeDuelo;

        private static readonly Color P1Color = new Color(0.25f, 0.55f, 1f);
        private static readonly Color P2Color = new Color(1f, 0.5f, 0.2f);

        private static readonly (string, string)[] Matchups =
        {
            ("eje", "bastion"), ("bastion", "eje"), ("eje", "eje"), ("bastion", "bastion"),
        };

        internal MatchSimulation Sim;
        internal readonly CombatClock Clock = new CombatClock();
        internal readonly GrayboxInput Input = new GrayboxInput();
        internal DuelCameraView CameraView;
        internal CpuBrain Cpu;
        internal bool ShowHitboxes;
        internal bool Paused;
        internal bool ShowTrainingPanel = true;
        internal bool ShowHelp = true;
        internal string Toast;
        internal float ToastTime;
        internal readonly List<InputHistoryEntry> History = new List<InputHistoryEntry>();

        private readonly FighterView[] _views = new FighterView[2];
        private readonly Dictionary<int, GameObject> _projectileViews = new Dictionary<int, GameObject>();
        private GrayboxFeedback _feedback;
        private GrayboxHud _hud;
        private Transform _world;
        private int _matchup;
        private bool _training;

        internal struct InputHistoryEntry
        {
            public sbyte Forward;
            public sbyte Lateral;
            public CombatButton Held;
            public int Ticks;
        }

        private void Awake()
        {
            QualitySettings.vSyncCount = 1;
            Application.targetFrameRate = -1;

            _world = new GameObject("GrayboxWorld").transform;
            BuildLighting();
            BuildArena();

            var camGo = new GameObject("CamaraDuelo");
            camGo.tag = "MainCamera";
            var cam = camGo.AddComponent<Camera>();
            cam.clearFlags = CameraClearFlags.SolidColor;
            cam.backgroundColor = new Color(0.07f, 0.08f, 0.11f);
            cam.nearClipPlane = 0.1f;
            cam.farClipPlane = 200f;
            camGo.AddComponent<AudioListener>();
            CameraView = new DuelCameraView(cam);
            CameraView.SetMode(InitialCamera);

            _feedback = new GrayboxFeedback(_world, camGo);
            _hud = new GrayboxHud(this);
            Cpu = new CpuBrain(Difficulty, Environment.TickCount);
            _training = StartInTraining;
            NewMatch();
        }

        // ------------------------------------------------------------------ Construcción de escena

        private void BuildLighting()
        {
            var sun = new GameObject("Sol").AddComponent<Light>();
            sun.type = LightType.Directional;
            sun.intensity = 1.3f;
            sun.color = new Color(1f, 0.96f, 0.9f);
            sun.shadows = LightShadows.Soft;
            sun.transform.rotation = Quaternion.Euler(52f, -35f, 0f);
            sun.transform.SetParent(_world, true);

            RenderSettings.ambientMode = UnityEngine.Rendering.AmbientMode.Flat;
            RenderSettings.ambientLight = new Color(0.38f, 0.4f, 0.48f);
        }

        private void BuildArena()
        {
            float radius = new CombatRules().ArenaRadius;

            var floor = GrayboxVisuals.Primitive(PrimitiveType.Cylinder, "Suelo", _world, new Color(0.22f, 0.24f, 0.28f));
            floor.transform.localScale = new Vector3(radius * 2f, 0.05f, radius * 2f);
            floor.transform.position = new Vector3(0f, -0.05f, 0f);

            // Anillos de referencia para leer distancias (cada 2 m).
            for (float r = 2f; r < radius; r += 2f)
            {
                var ring = GrayboxVisuals.Primitive(PrimitiveType.Cylinder, $"Anillo{r}", _world, new Color(0.28f, 0.3f, 0.35f));
                ring.transform.localScale = new Vector3(r * 2f, 0.002f, r * 2f);
                ring.transform.position = new Vector3(0f, 0.001f + r * 0.0001f, 0f);
            }

            // Muro bajo: límite visible de la arena.
            int segments = 32;
            for (int i = 0; i < segments; i++)
            {
                float a = i * Mathf.PI * 2f / segments;
                var seg = GrayboxVisuals.Primitive(PrimitiveType.Cube, $"Muro{i}", _world,
                    i % 2 == 0 ? new Color(0.35f, 0.37f, 0.43f) : new Color(0.3f, 0.32f, 0.38f));
                float r = radius + 0.25f;
                seg.transform.position = new Vector3(Mathf.Sin(a) * r, 0.5f, Mathf.Cos(a) * r);
                seg.transform.rotation = Quaternion.Euler(0f, a * Mathf.Rad2Deg, 0f);
                seg.transform.localScale = new Vector3(2f * Mathf.PI * r / segments + 0.05f, 1f, 0.3f);
            }

            // Pilares decorativos fuera del área (referencia de profundidad para la cámara).
            for (int i = 0; i < 6; i++)
            {
                float a = i * Mathf.PI * 2f / 6f + 0.3f;
                var pillar = GrayboxVisuals.Primitive(PrimitiveType.Cylinder, $"Pilar{i}", _world, new Color(0.45f, 0.42f, 0.5f));
                pillar.transform.position = new Vector3(Mathf.Sin(a) * (radius + 3f), 2f, Mathf.Cos(a) * (radius + 3f));
                pillar.transform.localScale = new Vector3(0.8f, 2f, 0.8f);
            }
        }

        private static CharacterDefinition Create(string id) =>
            id == "bastion" ? GrayboxRoster.CreateBastion() : GrayboxRoster.CreateEje();

        internal void NewMatch()
        {
            foreach (var v in _views) v?.Destroy();
            foreach (var p in _projectileViews.Values) Destroy(p);
            _projectileViews.Clear();

            var config = new MatchConfig
            {
                AllowLateral = CameraView.Mode != CameraMode.Lateral25D,
                TrainingMode = _training,
            };
            var (a, b) = Matchups[_matchup];
            Sim = new MatchSimulation(Create(a), Create(b), config);
            Clock.Reset();
            Cpu.Reset();
            Input.ClearPressed();
            History.Clear();

            _views[0] = new FighterView(Sim.Fighters[0], P1Color, _world);
            _views[1] = new FighterView(Sim.Fighters[1], P2Color, _world);
            CameraView.Snap();
        }

        internal bool Training => _training;
        internal string MatchupLabel => $"{Sim.Fighters[0].Def.DisplayName} vs {Sim.Fighters[1].Def.DisplayName}";

        // ------------------------------------------------------------------ Bucle

        private void Update()
        {
            HandleHotkeys();
            Input.Poll();

            if (!Paused)
            {
                int ticks = Clock.Advance(Time.deltaTime);
                for (int i = 0; i < ticks; i++) SimulateTick();
            }

            float alpha = Paused ? 1f : Clock.Alpha;
            var p1 = _views[0].InterpolatedPosition(alpha);
            var p2 = _views[1].InterpolatedPosition(alpha);
            CameraView.UpdateCamera(p1, p2, Time.deltaTime);

            for (int i = 0; i < 2; i++) _views[i].Render(Sim.Fighters[i], Sim, alpha, ShowHitboxes);
            RenderProjectiles();
            _feedback.Update(Time.deltaTime);
            if (ToastTime > 0f) ToastTime -= Time.deltaTime;
        }

        private void SimulateTick()
        {
            var f0 = Sim.Fighters[0];
            var f1 = Sim.Fighters[1];
            var right = CameraView.FlatRight;
            var forward = CameraView.FlatForward;

            var in0 = Input.BuildFrame(0, right, forward, f1.Position - f0.Position);
            InputFrame in1;
            if (PlayerTwoIsCpu)
            {
                Input.BuildFrame(1, right, forward, f0.Position - f1.Position); // descarta la entrada humana del P2
                in1 = Cpu.Think(Sim, 1);
            }
            else
            {
                in1 = Input.BuildFrame(1, right, forward, f0.Position - f1.Position);
            }

            RecordHistory(in0);
            Sim.Step(in0, in1);

            _views[0].OnTick(f0);
            _views[1].OnTick(f1);

            foreach (var e in Sim.Events) HandleEvent(e);
        }

        private void RecordHistory(InputFrame input)
        {
            if (History.Count > 0)
            {
                var last = History[History.Count - 1];
                if (last.Forward == input.Forward && last.Lateral == input.Lateral && last.Held == input.Held && input.Pressed == CombatButton.None)
                {
                    last.Ticks++;
                    History[History.Count - 1] = last;
                    return;
                }
            }
            History.Add(new InputHistoryEntry { Forward = input.Forward, Lateral = input.Lateral, Held = input.Held | input.Pressed, Ticks = 1 });
            if (History.Count > 18) History.RemoveAt(0);
        }

        private void HandleEvent(in CombatEvent e)
        {
            _feedback.Handle(e);
            switch (e.Type)
            {
                case CombatEventType.HitResolved:
                    if (e.Outcome == HitOutcome.Hit || e.Outcome == HitOutcome.GuardBreak)
                    {
                        _views[e.Defender].Flash(3);
                        _views[e.Defender].Shake(0.08f + 0.04f * (int)e.Intensity);
                        if (e.Intensity >= HitIntensity.Fuerte) CameraView.AddShake(0.05f + 0.05f * ((int)e.Intensity - 2), 0.18f);
                    }
                    else if (e.Outcome == HitOutcome.Parried)
                    {
                        _views[e.Attacker].Flash(4);
                    }
                    break;
                case CombatEventType.RoundStarted:
                    _views[0].SnapTo(Sim.Fighters[0]);
                    _views[1].SnapTo(Sim.Fighters[1]);
                    ShowToast($"RONDA {Sim.RoundNumber}");
                    break;
                case CombatEventType.FightStarted:
                    ShowToast("¡COMBATE!");
                    break;
                case CombatEventType.RoundEnded:
                    ShowToast(e.Winner < 0 ? "EMPATE" : (Sim.Fighters[0].Health <= 0 || Sim.Fighters[1].Health <= 0 ? "K.O." : "TIEMPO"));
                    break;
                case CombatEventType.MatchEnded:
                    ShowToast(e.Winner < 0 ? "EMPATE — R para repetir" : $"GANA P{e.Winner + 1} ({Sim.Fighters[e.Winner].Def.DisplayName}) — R para repetir", 999f);
                    ExportTelemetry(auto: true);
                    break;
                case CombatEventType.ComboCapReached:
                    ShowToast("Tope de combo: control devuelto", 1.2f);
                    break;
            }
        }

        private void RenderProjectiles()
        {
            var alive = new HashSet<int>();
            foreach (var p in Sim.Projectiles)
            {
                alive.Add(p.Id);
                if (!_projectileViews.TryGetValue(p.Id, out var go))
                {
                    go = GrayboxVisuals.Primitive(PrimitiveType.Sphere, "Proyectil", _world, p.Owner == 0 ? new Color(0.5f, 0.8f, 1f) : new Color(1f, 0.7f, 0.4f));
                    go.transform.localScale = Vector3.one * p.Radius * 2f;
                    _projectileViews[p.Id] = go;
                }
                go.transform.position = new Vector3(p.Position.X, p.Height, p.Position.Z);
            }
            var dead = new List<int>();
            foreach (var kv in _projectileViews)
            {
                if (!alive.Contains(kv.Key)) dead.Add(kv.Key);
            }
            foreach (var id in dead)
            {
                Destroy(_projectileViews[id]);
                _projectileViews.Remove(id);
            }
        }

        // ------------------------------------------------------------------ Herramientas

        private void HandleHotkeys()
        {
            if (Input.HotkeyDown(GrayboxKey.CamLateral)) SwitchCamera(CameraMode.Lateral25D);
            if (Input.HotkeyDown(GrayboxKey.CamDiorama)) SwitchCamera(CameraMode.DioramaEjeDuelo);
            if (Input.HotkeyDown(GrayboxKey.CamLibre)) SwitchCamera(CameraMode.ArenaLibre);
            if (Input.HotkeyDown(GrayboxKey.Hitboxes)) ShowHitboxes = !ShowHitboxes;
            if (Input.HotkeyDown(GrayboxKey.ToggleCpu))
            {
                PlayerTwoIsCpu = !PlayerTwoIsCpu;
                ShowToast(PlayerTwoIsCpu ? "P2: CPU" : "P2: humano");
            }
            if (Input.HotkeyDown(GrayboxKey.Difficulty))
            {
                Cpu.Difficulty = (CpuDifficulty)(((int)Cpu.Difficulty + 1) % 3);
                ShowToast($"Dificultad CPU: {Cpu.Difficulty}");
            }
            if (Input.HotkeyDown(GrayboxKey.DummyMode))
            {
                Cpu.Mode = (DummyMode)(((int)Cpu.Mode + 1) % 5);
                PlayerTwoIsCpu = true;
                ShowToast($"Rival: {Cpu.Mode}");
            }
            if (Input.HotkeyDown(GrayboxKey.ToggleTraining))
            {
                _training = !_training;
                NewMatch();
                ShowToast(_training ? "Modo ENTRENAMIENTO" : "Modo VERSUS");
            }
            if (Input.HotkeyDown(GrayboxKey.ExportTelemetry)) ExportTelemetry(auto: false);
            if (Input.HotkeyDown(GrayboxKey.ToggleShake))
            {
                CameraView.ShakeEnabled = !CameraView.ShakeEnabled;
                ShowToast(CameraView.ShakeEnabled ? "Sacudida de cámara: SÍ" : "Sacudida de cámara: NO");
            }
            if (Input.HotkeyDown(GrayboxKey.ToggleHitStop))
            {
                Sim.Config.HitStopEnabled = !Sim.Config.HitStopEnabled;
                ShowToast(Sim.Config.HitStopEnabled ? "Hit stop: SÍ" : "Hit stop: NO");
            }
            if (Input.HotkeyDown(GrayboxKey.Reset))
            {
                if (Sim.Phase == MatchPhase.MatchOver || !_training) { NewMatch(); ShowToast("Partida reiniciada"); }
                else { Sim.ResetPositions(); _views[0].SnapTo(Sim.Fighters[0]); _views[1].SnapTo(Sim.Fighters[1]); CameraView.Snap(); }
            }
            if (Input.HotkeyDown(GrayboxKey.Pause)) Paused = !Paused;
            if (Input.HotkeyDown(GrayboxKey.TrainingPanel)) ShowTrainingPanel = !ShowTrainingPanel;
            if (Input.HotkeyDown(GrayboxKey.Help)) ShowHelp = !ShowHelp;
            if (Input.HotkeyDown(GrayboxKey.Matchup))
            {
                _matchup = (_matchup + 1) % Matchups.Length;
                NewMatch();
                ShowToast(MatchupLabel);
            }
        }

        private void SwitchCamera(CameraMode mode)
        {
            CameraView.SetMode(mode);
            // El modo lateral 2.5D implica combate en línea: se reinicia la partida para comparar en igualdad.
            NewMatch();
            ShowToast(mode == CameraMode.Lateral25D ? "Cámara A: 2.5D lateral (sin movimiento lateral)"
                : mode == CameraMode.DioramaEjeDuelo ? "Cámara B: diorama con eje de duelo" : "Cámara C: arena libre");
        }

        internal void ShowToast(string text, float seconds = 1.6f)
        {
            Toast = text;
            ToastTime = seconds;
        }

        private void ExportTelemetry(bool auto)
        {
            try
            {
                string dir = Path.Combine(Application.persistentDataPath, "telemetria");
                Directory.CreateDirectory(dir);
                string file = Path.Combine(dir, $"umbral_{DateTime.Now:yyyyMMdd_HHmmss}_{CameraView.Mode}.csv");
                File.WriteAllText(file, Sim.Telemetry.ToCsv());
                if (!auto) ShowToast("Telemetría guardada en " + file, 4f);
                Debug.Log("[Umbral] Telemetría guardada en " + file);
            }
            catch (Exception ex)
            {
                Debug.LogWarning("[Umbral] No se pudo guardar la telemetría: " + ex.Message);
            }
        }

        private void OnGUI()
        {
            _hud?.Draw();
        }
    }
}
