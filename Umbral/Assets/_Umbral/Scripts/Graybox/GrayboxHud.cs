using System.Text;
using Umbral.AI;
using Umbral.CameraMath;
using Umbral.Combat;
using UnityEngine;

namespace Umbral.Graybox
{
    /// <summary>
    /// HUD de graybox con IMGUI (sin dependencias de UI): vida con grieta, Firmeza, Energía en 3 segmentos,
    /// Resonancia, rondas, temporizador y un panel de entrenamiento con estado, frame data, ventaja e historial de entradas.
    /// </summary>
    public sealed class GrayboxHud
    {
        private readonly GrayboxBootstrap _g;
        private GUIStyle _label;
        private GUIStyle _labelRight;
        private GUIStyle _big;
        private GUIStyle _small;
        private GUIStyle _box;
        private float _scale = 1f;

        public GrayboxHud(GrayboxBootstrap g)
        {
            _g = g;
        }

        private void EnsureStyles()
        {
            _scale = Mathf.Max(1f, Screen.height / 900f);
            if (_label != null && Mathf.Approximately(_label.fontSize, Mathf.RoundToInt(15 * _scale))) return;
            _label = new GUIStyle(GUI.skin.label) { fontSize = Mathf.RoundToInt(15 * _scale), richText = true };
            _label.normal.textColor = Color.white;
            _labelRight = new GUIStyle(_label) { alignment = TextAnchor.UpperRight };
            _big = new GUIStyle(_label) { fontSize = Mathf.RoundToInt(42 * _scale), alignment = TextAnchor.MiddleCenter, fontStyle = FontStyle.Bold };
            _small = new GUIStyle(_label) { fontSize = Mathf.RoundToInt(12 * _scale) };
            _box = new GUIStyle(GUI.skin.box);
        }

        public void Draw()
        {
            var sim = _g.Sim;
            if (sim == null) return;
            EnsureStyles();

            float w = Screen.width;
            float s = _scale;
            float barW = Mathf.Min(520f * s, w * 0.38f);
            float margin = 24f * s;

            DrawFighterBars(sim, sim.Fighters[0], new Rect(margin, margin, barW, 26f * s), mirrored: false);
            DrawFighterBars(sim, sim.Fighters[1], new Rect(w - margin - barW, margin, barW, 26f * s), mirrored: true);

            // Temporizador y ronda.
            string timer = _g.Training ? "∞" : Mathf.CeilToInt(Mathf.Max(0, sim.RoundTicksLeft) / (float)CombatClock.TicksPerSecond).ToString();
            GUI.Label(new Rect(w * 0.5f - 60f * s, margin - 8f * s, 120f * s, 50f * s), timer, _big);
            var center = new GUIStyle(_small) { alignment = TextAnchor.UpperCenter };
            GUI.Label(new Rect(w * 0.5f - 150f * s, margin + 40f * s, 300f * s, 20f * s),
                $"{(_g.Training ? "ENTRENAMIENTO" : $"Ronda {sim.RoundNumber}")} · {CameraName(_g.CameraView.Mode)} · {_g.MatchupLabel}", center);

            if (_g.ToastTime > 0f && !string.IsNullOrEmpty(_g.Toast))
            {
                GUI.Label(new Rect(0f, Screen.height * 0.3f, w, 80f * s), _g.Toast, _big);
            }
            if (_g.Paused) GUI.Label(new Rect(0f, Screen.height * 0.45f, w, 80f * s), "PAUSA", _big);

            if (_g.ShowTrainingPanel) DrawTrainingPanel(sim);
            if (_g.ShowHelp) DrawHelp();
        }

        private void DrawFighterBars(MatchSimulation sim, Fighter f, Rect r, bool mirrored)
        {
            float s = _scale;
            var rules = sim.Rules;

            // Nombre y victorias.
            string wins = new string('●', f.Wins) + new string('○', Mathf.Max(0, rules.RoundsToWin - f.Wins));
            string who = f.Index == 0 ? "P1" : (_g.PlayerTwoIsCpu ? $"CPU {(_g.Cpu.Mode == DummyMode.Cpu ? _g.Cpu.Difficulty.ToString() : _g.Cpu.Mode.ToString())}" : "P2");
            GUI.Label(new Rect(r.x, r.y - 22f * s, r.width, 22f * s), $"<b>{who} · {f.Def.DisplayName}</b>  {wins}", mirrored ? _labelRight : _label);

            // Vida (amarillo) + grieta (blanco) sobre fondo rojo oscuro.
            Bar(r, 1f, new Color(0.35f, 0.05f, 0.05f), mirrored);
            float hp = Mathf.Clamp01((float)f.Health / f.Def.MaxHealth);
            float crack = Mathf.Clamp01((float)(f.Health + f.Grieta) / f.Def.MaxHealth);
            Bar(r, crack, new Color(0.95f, 0.95f, 0.95f, 0.8f), mirrored);
            Bar(r, hp, new Color(1f, 0.82f, 0.2f), mirrored);

            // Firmeza.
            var fr = new Rect(r.x, r.yMax + 3f * s, r.width * 0.6f, 7f * s);
            if (mirrored) fr.x = r.xMax - fr.width;
            Bar(fr, 1f, new Color(0.1f, 0.15f, 0.2f), mirrored);
            Bar(fr, Mathf.Clamp01(f.Firmeza / f.Def.MaxFirmeza), Color.Lerp(new Color(1f, 0.3f, 0.2f), new Color(0.3f, 0.9f, 1f), f.Firmeza / f.Def.MaxFirmeza), mirrored);

            // Energía: 3 segmentos.
            float segW = 46f * s;
            float segH = 12f * s;
            int segments = rules.MaxEnergy / rules.EnergySegment;
            for (int i = 0; i < segments; i++)
            {
                float x = mirrored ? r.xMax - (i + 1) * (segW + 4f * s) : r.x + i * (segW + 4f * s);
                var sr = new Rect(x, fr.yMax + 5f * s, segW, segH);
                float fill = Mathf.Clamp01((f.Energy - i * rules.EnergySegment) / (float)rules.EnergySegment);
                Bar(sr, 1f, new Color(0.12f, 0.12f, 0.2f), mirrored);
                Bar(sr, fill, fill >= 1f ? new Color(0.5f, 0.6f, 1f) : new Color(0.35f, 0.4f, 0.7f), mirrored);
            }

            // Estado especial.
            var sb = new StringBuilder();
            if (f.ResonanceActive) sb.Append($"<color=#ffd24d><b>RESONANCIA {f.ResonanceTicksLeft / 60f:0.0}s</b></color>  ");
            else if (!f.ResonanceUsed) sb.Append("<color=#998855>Resonancia lista</color>  ");
            if (!f.LiberationUsed && f.Energy >= rules.LiberationCost) sb.Append("<color=#88ffff>Liberación</color>  ");
            if (f.ComboHits > 1 && f.IsInComboState) sb.Append($"<color=#ff8866><b>{f.ComboHits} golpes · {f.ComboDamage}</b></color>");
            GUI.Label(new Rect(r.x, fr.yMax + segH + 8f * s, r.width, 22f * s), sb.ToString(), mirrored ? _labelRight : _label);
        }

        private static void Bar(Rect r, float fill, Color c, bool mirrored)
        {
            if (fill <= 0f) return;
            var prev = GUI.color;
            GUI.color = c;
            float width = r.width * fill;
            var fr = mirrored ? new Rect(r.xMax - width, r.y, width, r.height) : new Rect(r.x, r.y, width, r.height);
            GUI.DrawTexture(fr, Texture2D.whiteTexture);
            GUI.color = prev;
        }

        private void DrawTrainingPanel(MatchSimulation sim)
        {
            float s = _scale;
            var rect = new Rect(16f * s, Screen.height - 330f * s, 440f * s, 314f * s);
            GUI.Box(rect, GUIContent.none, _box);
            GUILayout.BeginArea(new Rect(rect.x + 10f * s, rect.y + 6f * s, rect.width - 20f * s, rect.height - 12f * s));

            foreach (var f in sim.Fighters)
            {
                var a = f.Action;
                string data = a != null
                    ? $"  <color=#aaaaaa>[pre {a.Startup} · act {a.Active} · rec {a.Recovery} · daño {a.Damage}]</color>"
                    : "";
                GUILayout.Label($"<b>P{f.Index + 1}</b> {f.StateLabel}{data}", _small);
            }

            string adv = sim.LastAdvantage.HasValue
                ? $"{sim.LastAdvantageAction}: P{sim.LastAdvantageAttacker + 1} {(sim.LastAdvantage.Value >= 0 ? "+" : "")}{sim.LastAdvantage.Value} ticks"
                : "—";
            GUILayout.Label($"Ventaja tras la última interacción: <b>{adv}</b>", _small);
            GUILayout.Label($"Distancia: {sim.Distance:0.00} m · Hit stop: {(sim.Config.HitStopEnabled ? "sí" : "no")} · Hitboxes: {(_g.ShowHitboxes ? "sí" : "no")} · Sacudida: {(_g.CameraView.ShakeEnabled ? "sí" : "no")}", _small);

            GUILayout.Space(4f * s);
            GUILayout.Label("<b>Historial de entradas P1</b> (más reciente arriba)", _small);
            for (int i = _g.History.Count - 1; i >= 0 && i >= _g.History.Count - 11; i--)
            {
                var h = _g.History[i];
                GUILayout.Label($"{h.Ticks,4}  {Arrow(h.Forward, h.Lateral)}  {Buttons(h.Held)}", _small);
            }
            GUILayout.EndArea();
        }

        private static string Arrow(sbyte forward, sbyte lateral)
        {
            if (forward == 0 && lateral == 0) return "·";
            string f = forward > 0 ? "adelante" : (forward < 0 ? "atrás" : "");
            string l = lateral > 0 ? "lat+" : (lateral < 0 ? "lat−" : "");
            return (f + " " + l).Trim();
        }

        private static string Buttons(CombatButton b)
        {
            if (b == CombatButton.None) return "";
            var sb = new StringBuilder();
            if ((b & CombatButton.Rapida) != 0) sb.Append("[Ráp]");
            if ((b & CombatButton.Fuerte) != 0) sb.Append("[Fue]");
            if ((b & CombatButton.Poder) != 0) sb.Append("[Pod]");
            if ((b & CombatButton.Guardia) != 0) sb.Append("[Gua]");
            if ((b & CombatButton.Esquiva) != 0) sb.Append("[Esq]");
            return sb.ToString();
        }

        private void DrawHelp()
        {
            float s = _scale;
            var rect = new Rect(Screen.width - 456f * s, Screen.height - 330f * s, 440f * s, 314f * s);
            GUI.Box(rect, GUIContent.none, _box);
            GUILayout.BeginArea(new Rect(rect.x + 10f * s, rect.y + 6f * s, rect.width - 20f * s, rect.height - 12f * s));
            GUILayout.Label("<b>Controles</b> (H oculta esta ayuda)", _small);
            GUILayout.Label("P1: mover WASD · J Rápida · K Fuerte · L Poder · Espacio Guardia · I Esquiva · O Fuerte+Poder", _small);
            GUILayout.Label("P2: flechas · Num1/2/3 · Num0 Guardia · Num5 Esquiva · Num6 Fuerte+Poder", _small);
            GUILayout.Label("Mando: □/X Rápida · △/Y Fuerte · ○/B Poder · R1 Guardia · ✕/A Esquiva · R2 Fuerte+Poder · L1 Liberación · L2 Impulso", _small);
            GUILayout.Label("Adelante/atrás + botón = variante · Fuerte adelante = Quiebre · Fuerte atrás = Lanzador", _small);
            GUILayout.Label("Fuerte+Poder: Resonancia (1/ronda); dentro: Descarga, o Definitiva con 3 segmentos", _small);
            GUILayout.Label("Guardia+Esquiva recibiendo: Liberación (2 segmentos) · Poder+Esquiva en Resonancia: Impulso", _small);
            GUILayout.Space(4f * s);
            GUILayout.Label("<b>Herramientas</b>", _small);
            GUILayout.Label("F1/F2/F3 cámara A/B/C · F4 hitboxes · F5 CPU/humano · F6 dificultad · F7 dummy", _small);
            GUILayout.Label("F8 versus/entrenamiento · F9 guardar telemetría · F10 sacudida · F11 hit stop", _small);
            GUILayout.Label("C cambiar enfrentamiento · R reiniciar · Esc/P pausa · Tab panel de entrenamiento", _small);
            GUILayout.Label($"Entrada: {(_g.Input.UsingNewInputSystem ? "Input System" : "Input Manager (solo teclado)")}", _small);
            GUILayout.EndArea();
        }

        private static string CameraName(CameraMode mode) =>
            mode == CameraMode.Lateral25D ? "Cámara A 2.5D" : mode == CameraMode.DioramaEjeDuelo ? "Cámara B diorama" : "Cámara C libre";
    }
}
