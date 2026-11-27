using System.Collections.Generic;
using Umbral.Combat;

namespace Umbral.Tests
{
    /// <summary>Utilidades para escribir pruebas de combate legibles.</summary>
    internal static class SimTestUtil
    {
        public static MatchSimulation NewFight(CharacterDefinition p1 = null, CharacterDefinition p2 = null, MatchConfig config = null)
        {
            var sim = new MatchSimulation(p1 ?? GrayboxRoster.CreateEje(), p2 ?? GrayboxRoster.CreateEje(), config ?? new MatchConfig());
            int guard = 0;
            while (sim.Phase != MatchPhase.Fighting && guard++ < 1000) sim.Step(InputFrame.Empty, InputFrame.Empty);
            return sim;
        }

        public static void Place(MatchSimulation sim, float separation)
        {
            sim.Fighters[0].Position = new Vec2(-separation / 2f, 0f);
            sim.Fighters[1].Position = new Vec2(separation / 2f, 0f);
            sim.Fighters[0].Facing = new Vec2(1f, 0f);
            sim.Fighters[1].Facing = new Vec2(-1f, 0f);
        }

        public static InputFrame Press(CombatButton b, sbyte forward = 0, sbyte lateral = 0) =>
            new InputFrame { Pressed = b, Held = b, Forward = forward, Lateral = lateral };

        public static InputFrame Hold(CombatButton b, sbyte forward = 0) =>
            new InputFrame { Held = b, Forward = forward };

        /// <summary>
        /// Avanza n ticks efectivos de combate (los ticks de hit stop no cuentan).
        /// Las pulsaciones (Pressed) solo se envían en el primer paso; lo mantenido (Held) en todos.
        /// Devuelve todos los eventos emitidos.
        /// </summary>
        public static List<CombatEvent> Run(MatchSimulation sim, int ticks, InputFrame p1 = default, InputFrame p2 = default)
        {
            var events = new List<CombatEvent>();
            long target = sim.SimTick + ticks;
            int guard = 0;
            bool first = true;
            while (sim.SimTick < target && guard++ < ticks * 50 + 1000)
            {
                var a = p1;
                var b = p2;
                if (!first)
                {
                    a.Pressed = CombatButton.None;
                    b.Pressed = CombatButton.None;
                }
                first = false;
                sim.Step(a, b);
                events.AddRange(sim.Events);
                if (sim.Phase != MatchPhase.Fighting) break;
            }
            return events;
        }

        public static bool Has(List<CombatEvent> events, CombatEventType type, HitOutcome outcome = HitOutcome.None)
        {
            foreach (var e in events)
            {
                if (e.Type == type && (outcome == HitOutcome.None || e.Outcome == outcome)) return true;
            }
            return false;
        }

        public static int Count(List<CombatEvent> events, CombatEventType type, HitOutcome outcome = HitOutcome.None)
        {
            int n = 0;
            foreach (var e in events)
            {
                if (e.Type == type && (outcome == HitOutcome.None || e.Outcome == outcome)) n++;
            }
            return n;
        }
    }
}
