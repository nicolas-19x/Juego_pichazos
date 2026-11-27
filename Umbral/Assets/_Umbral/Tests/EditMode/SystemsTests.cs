using System;
using NUnit.Framework;
using Umbral.AI;
using Umbral.CameraMath;
using Umbral.Combat;
using static Umbral.Tests.SimTestUtil;

namespace Umbral.Tests
{
    public class ComboTests
    {
        [Test]
        public void Cadena_RapidaRapidaFuerte_Conecta()
        {
            var sim = NewFight();
            Place(sim, 1.1f);
            var ev = Run(sim, 8, Press(CombatButton.Rapida));
            ev.AddRange(Run(sim, 2, Press(CombatButton.Rapida)));
            ev.AddRange(Run(sim, 9));
            ev.AddRange(Run(sim, 2, Press(CombatButton.Fuerte)));
            ev.AddRange(Run(sim, 20));
            Assert.AreEqual(3, Count(ev, CombatEventType.HitResolved, HitOutcome.Hit), "los tres golpes de la cadena conectan");
            Assert.Less(sim.Fighters[1].Health, sim.Fighters[1].Def.MaxHealth - 40 - 45);
        }

        [Test]
        public void Escalado_ReduceElDanioDeCadaGolpeExtra()
        {
            var sim = NewFight();
            Place(sim, 1.1f);
            var def = sim.Fighters[1];
            def.ComboHits = 5;
            def.State = FighterStateKind.Hitstun;
            def.StateDuration = 100;
            var rapida = sim.Fighters[0].Def.GetAction("eje_rapida");
            Run(sim, rapida.Startup + 1, Press(CombatButton.Rapida));
            int expected = (int)Math.Round(rapida.Damage * Math.Max(sim.Rules.MinComboScaling, 1f - sim.Rules.ComboScalingStep * 5));
            Assert.AreEqual(def.Def.MaxHealth - expected, def.Health);
        }

        [Test]
        public void Escalado_TieneMinimo()
        {
            var sim = NewFight();
            Place(sim, 1.1f);
            var def = sim.Fighters[1];
            def.ComboHits = 50;
            def.State = FighterStateKind.Hitstun;
            def.StateDuration = 100;
            var rapida = sim.Fighters[0].Def.GetAction("eje_rapida");
            Run(sim, rapida.Startup + 1, Press(CombatButton.Rapida));
            int expected = (int)Math.Round(rapida.Damage * sim.Rules.MinComboScaling);
            Assert.AreEqual(def.Def.MaxHealth - expected, def.Health);
        }

        [Test]
        public void MismaAccion_NoSeRepiteEnUnaCadena()
        {
            var eje = GrayboxRoster.CreateEje();
            // Se añade una ruta que intentaría repetir la misma acción.
            eje.GetAction("eje_rapida2").CancelInto.Add(new CancelRoute(CombatButton.Rapida, "eje_rapida"));
            var sim = NewFight(eje);
            Place(sim, 1.1f);
            Run(sim, 8, Press(CombatButton.Rapida));
            Run(sim, 2, Press(CombatButton.Rapida));
            Run(sim, 9);
            Run(sim, 1, Press(CombatButton.Rapida));
            Assert.AreEqual("eje_rapida2", sim.Fighters[0].Action?.Id, "no puede volver a eje_rapida dentro de la cadena");
        }

        [Test]
        public void Lanzador_SoloLanzaUnaVezPorCombo()
        {
            var sim = NewFight();
            Place(sim, 1.1f);
            var def = sim.Fighters[1];
            def.ComboLaunches = sim.Rules.MaxLaunchesPerCombo;
            def.ComboHits = 1;
            def.State = FighterStateKind.Hitstun;
            def.StateDuration = 100;
            var lanzador = sim.Fighters[0].Def.GetAction("eje_lanzador");
            Run(sim, lanzador.Startup + 1, Press(CombatButton.Fuerte, forward: -1));
            Assert.AreNotEqual(FighterStateKind.Airborne, def.State);
        }

        [Test]
        public void Lanzador_LevantaAlRivalYEsteCae()
        {
            var sim = NewFight();
            Place(sim, 1.1f);
            var lanzador = sim.Fighters[0].Def.GetAction("eje_lanzador");
            Run(sim, lanzador.Startup + 1, Press(CombatButton.Fuerte, forward: -1));
            Assert.AreEqual(FighterStateKind.Airborne, sim.Fighters[1].State);
            var ev = Run(sim, 120);
            Assert.IsTrue(Has(ev, CombatEventType.Knockdown));
            Assert.AreEqual(0f, sim.Fighters[1].Height);
        }

        [Test]
        public void TopeDeCombo_DevuelveElControlAlDefensor()
        {
            var sim = NewFight();
            Place(sim, 1.1f);
            var def = sim.Fighters[1];
            def.ComboHits = 3;
            def.ComboTicks = sim.Rules.MaxComboTicks;
            def.State = FighterStateKind.Hitstun;
            def.StateDuration = 500;
            var ev = Run(sim, 2);
            Assert.IsTrue(Has(ev, CombatEventType.ComboCapReached));
            Assert.AreEqual(FighterStateKind.Neutral, def.State);
            Assert.Greater(def.InvulnTicks, 0);
        }
    }

    public class ResourceTests
    {
        [Test]
        public void Resonancia_SeguraSeActivaUnaVezPorRonda()
        {
            var sim = NewFight();
            Place(sim, 4f);
            var ev = Run(sim, 20, Press(CombatButton.Fuerte | CombatButton.Poder));
            Assert.IsTrue(Has(ev, CombatEventType.ResonanceStarted));
            Assert.IsTrue(sim.Fighters[0].ResonanceActive);

            // Se deja expirar y se intenta de nuevo: no debe volver a activarse.
            Run(sim, sim.Fighters[0].Def.ResonanceSafeTicks + 5);
            Assert.IsFalse(sim.Fighters[0].ResonanceActive);
            var again = Run(sim, 30, Press(CombatButton.Fuerte | CombatButton.Poder));
            Assert.IsFalse(Has(again, CombatEventType.ResonanceStarted));
        }

        [Test]
        public void Resonancia_AcordeLigeramenteTardioSigueFuncionando()
        {
            var sim = NewFight();
            Place(sim, 4f);
            Run(sim, 1, Press(CombatButton.Fuerte));
            var ev = Run(sim, 20, Press(CombatButton.Poder));
            Assert.IsTrue(Has(ev, CombatEventType.ResonanceStarted));
        }

        [Test]
        public void Resonancia_EntradaArriesgadaAlConectar()
        {
            var sim = NewFight();
            Place(sim, 2.5f);
            var asalto = sim.Fighters[0].Def.GetAction("eje_asalto");
            var ev = Run(sim, asalto.Startup + asalto.Active, Press(CombatButton.Poder, forward: 1));
            Assert.IsTrue(Has(ev, CombatEventType.HitResolved, HitOutcome.Hit));
            Assert.IsTrue(sim.Fighters[0].ResonanceActive);
            Assert.AreEqual(sim.Fighters[0].Def.ResonanceRiskyTicks, sim.Fighters[0].ResonanceTicksLeft, 30);
        }

        [Test]
        public void Descarga_TerminaLaResonancia()
        {
            var sim = NewFight();
            Place(sim, 4f);
            Run(sim, 30, Press(CombatButton.Fuerte | CombatButton.Poder));
            Assert.IsTrue(sim.Fighters[0].ResonanceActive);
            Run(sim, 2, Press(CombatButton.Fuerte | CombatButton.Poder));
            Assert.AreEqual("eje_descarga", sim.Fighters[0].Action?.Id);
            Assert.IsFalse(sim.Fighters[0].ResonanceActive);
        }

        [Test]
        public void Definitiva_RequiereResonanciaYTresSegmentos()
        {
            var sim = NewFight();
            Place(sim, 4f);
            sim.Fighters[0].Energy = sim.Rules.MaxEnergy;
            // Fuera de Resonancia, el acorde activa Resonancia (no la Definitiva).
            Run(sim, 30, Press(CombatButton.Fuerte | CombatButton.Poder));
            Assert.IsTrue(sim.Fighters[0].ResonanceActive);
            sim.Fighters[0].Energy = sim.Rules.MaxEnergy;
            Run(sim, 2, Press(CombatButton.Fuerte | CombatButton.Poder));
            Assert.AreEqual("eje_definitiva", sim.Fighters[0].Action?.Id);
            Assert.Less(sim.Fighters[0].Energy, 100);
        }

        [Test]
        public void ResonanciaBloqueada_DejaGrietaQueSeRecuperaAlGolpear()
        {
            var sim = NewFight();
            Place(sim, 1.2f);
            var att = sim.Fighters[0];
            var def = sim.Fighters[1];
            att.ResonanceActive = true;
            att.ResonanceUsed = true;
            att.ResonanceTicksLeft = 600;
            def.State = FighterStateKind.Guard;
            Run(sim, 20, Press(CombatButton.Fuerte), Hold(CombatButton.Guardia));
            Assert.Greater(def.Grieta, 0);
            int healthWithCrack = def.Health;

            // El defensor golpea: recupera su grieta.
            Place(sim, 1.2f);
            Run(sim, 40);
            Run(sim, 10, default, Press(CombatButton.Rapida));
            Assert.AreEqual(0, def.Grieta);
            Assert.Greater(def.Health, healthWithCrack);
        }

        [Test]
        public void Liberacion_CuestaEnergiaYUnaVezPorRonda()
        {
            var sim = NewFight();
            Place(sim, 1.1f);
            var def = sim.Fighters[1];
            def.Energy = 300;
            def.State = FighterStateKind.Hitstun;
            def.StateDuration = 60;
            def.ComboHits = 2;
            var ev = Run(sim, 2, default, Press(CombatButton.Guardia | CombatButton.Esquiva));
            Assert.IsTrue(Has(ev, CombatEventType.Liberation));
            Assert.AreEqual(100, def.Energy, 10);
            Assert.AreEqual(FighterStateKind.Stunned, sim.Fighters[0].State);

            def.State = FighterStateKind.Hitstun;
            def.StateDuration = 60;
            def.Energy = 300;
            var again = Run(sim, 2, default, Press(CombatButton.Guardia | CombatButton.Esquiva));
            Assert.IsFalse(Has(again, CombatEventType.Liberation));
        }

        [Test]
        public void Liberacion_SinEnergiaNoFunciona()
        {
            var sim = NewFight();
            var def = sim.Fighters[1];
            def.Energy = 100;
            def.State = FighterStateKind.Hitstun;
            def.StateDuration = 60;
            var ev = Run(sim, 2, default, Press(CombatButton.Guardia | CombatButton.Esquiva));
            Assert.IsFalse(Has(ev, CombatEventType.Liberation));
        }
    }

    public class MatchTests
    {
        [Test]
        public void KO_TerminaLaRondaYSumaVictoria()
        {
            var sim = NewFight();
            Place(sim, 1.2f);
            sim.Fighters[1].Health = 10;
            var ev = Run(sim, 10, Press(CombatButton.Rapida));
            Assert.IsTrue(Has(ev, CombatEventType.RoundEnded));
            Assert.AreEqual(1, sim.Fighters[0].Wins);
            Assert.AreEqual(MatchPhase.RoundOver, sim.Phase);
        }

        [Test]
        public void Partida_AlMejorDeTres()
        {
            var sim = NewFight();
            for (int round = 0; round < 2; round++)
            {
                int guard = 0;
                while (sim.Phase != MatchPhase.Fighting && guard++ < 1000) sim.Step(default, default);
                Place(sim, 1.2f);
                sim.Fighters[1].Health = 10;
                Run(sim, 10, Press(CombatButton.Rapida));
            }
            int g = 0;
            while (sim.Phase != MatchPhase.MatchOver && g++ < 1000) sim.Step(default, default);
            Assert.AreEqual(MatchPhase.MatchOver, sim.Phase);
            Assert.AreEqual(0, sim.MatchWinner);
        }

        [Test]
        public void TiempoAgotado_GanaQuienTieneMasVida()
        {
            var config = new MatchConfig();
            config.Rules.RoundTicks = 30;
            var sim = NewFight(config: config);
            sim.Fighters[0].Health -= 100;
            var ev = Run(sim, 40);
            Assert.IsTrue(Has(ev, CombatEventType.RoundEnded));
            Assert.AreEqual(1, sim.Fighters[1].Wins);
        }

        [Test]
        public void Entrenamiento_NoTerminaLaRonda()
        {
            var sim = NewFight(config: new MatchConfig { TrainingMode = true });
            Place(sim, 1.2f);
            sim.Fighters[1].Health = 10;
            Run(sim, 20, Press(CombatButton.Rapida));
            Assert.AreEqual(MatchPhase.Fighting, sim.Phase);
            Assert.Greater(sim.Fighters[1].Health, 0);
        }
    }

    public class RobustnessTests
    {
        private static InputFrame RandomInput(Random rng)
        {
            var f = new InputFrame
            {
                Forward = (sbyte)rng.Next(-1, 2),
                Lateral = (sbyte)rng.Next(-1, 2),
            };
            if (rng.NextDouble() < 0.15) f.Pressed = (CombatButton)(1 << rng.Next(5));
            if (rng.NextDouble() < 0.03) f.Pressed |= CombatButton.Fuerte | CombatButton.Poder;
            if (rng.NextDouble() < 0.3) f.Held |= CombatButton.Guardia;
            f.Held |= f.Pressed;
            return f;
        }

        [Test]
        public void Fuzz_EntradasAleatoriasMantienenInvariantes()
        {
            var rng = new Random(7);
            var sim = new MatchSimulation(GrayboxRoster.CreateEje(), GrayboxRoster.CreateBastion());
            for (int i = 0; i < 30000 && sim.Phase != MatchPhase.MatchOver; i++)
            {
                sim.Step(RandomInput(rng), RandomInput(rng));
                foreach (var f in sim.Fighters)
                {
                    Assert.That(f.Health, Is.InRange(0, f.Def.MaxHealth));
                    Assert.That(f.Energy, Is.InRange(0, sim.Rules.MaxEnergy));
                    Assert.IsFalse(float.IsNaN(f.Position.X) || float.IsNaN(f.Position.Z) || float.IsNaN(f.Height));
                    Assert.LessOrEqual(f.Position.Length, sim.Rules.ArenaRadius + 0.01f);
                    Assert.GreaterOrEqual(f.Height, 0f);
                    Assert.LessOrEqual(f.ComboTicks, sim.Rules.MaxComboTicks + 1);
                }
            }
        }

        [Test]
        public void Determinismo_MismasEntradasMismoResultado()
        {
            long Play()
            {
                var rng = new Random(99);
                var sim = new MatchSimulation(GrayboxRoster.CreateEje(), GrayboxRoster.CreateBastion());
                for (int i = 0; i < 5000; i++) sim.Step(RandomInput(rng), RandomInput(rng));
                return sim.StateHash();
            }
            Assert.AreEqual(Play(), Play());
        }

        [Test]
        public void Cpu_ContraCpu_LaPartidaTermina()
        {
            foreach (var difficulty in new[] { CpuDifficulty.Facil, CpuDifficulty.Normal, CpuDifficulty.Dificil })
            {
                var sim = new MatchSimulation(GrayboxRoster.CreateEje(), GrayboxRoster.CreateBastion());
                var a = new CpuBrain(difficulty, 1);
                var b = new CpuBrain(difficulty, 2);
                int ticks = 0;
                while (sim.Phase != MatchPhase.MatchOver && ticks++ < 60 * 60 * 12)
                {
                    sim.Step(a.Think(sim, 0), b.Think(sim, 1));
                }
                Assert.AreEqual(MatchPhase.MatchOver, sim.Phase, $"dificultad {difficulty}");
                Assert.GreaterOrEqual(sim.Telemetry.Rounds.Count, 2);
            }
        }

        [Test]
        public void Cpu_UsaVariasAccionesYDefiende()
        {
            var sim = new MatchSimulation(GrayboxRoster.CreateEje(), GrayboxRoster.CreateEje());
            var a = new CpuBrain(CpuDifficulty.Normal, 3);
            var b = new CpuBrain(CpuDifficulty.Normal, 4);
            for (int i = 0; i < 60 * 60 * 3 && sim.Phase != MatchPhase.MatchOver; i++) sim.Step(a.Think(sim, 0), b.Think(sim, 1));
            int distinct = 0;
            int blocked = 0;
            foreach (var s in sim.Telemetry.Actions)
            {
                if (s.Uses > 0) distinct++;
                blocked += s.Blocked;
            }
            Assert.GreaterOrEqual(distinct, 5, "la CPU no debe depender de una sola acción");
            Assert.Greater(blocked, 0, "la CPU debe defender alguna vez");
        }

        [Test]
        public void Telemetria_ExportaCsv()
        {
            var sim = NewFight();
            Place(sim, 1.2f);
            Run(sim, 20, Press(CombatButton.Rapida));
            string csv = sim.Telemetry.ToCsv();
            StringAssert.Contains("eje_rapida", csv);
            StringAssert.StartsWith("section,", csv);
        }
    }

    public class CameraTests
    {
        [Test]
        public void Lateral_ColocaAlJugador1ALaIzquierda()
        {
            var solver = new DuelCameraSolver();
            var pose = solver.Solve(CameraMode.Lateral25D, new Vec2(-2, 0), 0, new Vec2(2, 0), 0);
            // Mirando hacia +Z, la derecha de pantalla es +X: el jugador 1 (x=-2) queda a la izquierda.
            var look = new Vec2(pose.LookAt.X - pose.Position.X, pose.LookAt.Z - pose.Position.Z).Normalized;
            var right = new Vec2(look.Z, -look.X);
            Assert.Greater(Vec2.Dot(new Vec2(2, 0) - new Vec2(-2, 0), right), 0f);
        }

        [Test]
        public void Diorama_NoSaltaAlOtroLadoCuandoSeCruzan()
        {
            var solver = new DuelCameraSolver();
            var before = solver.Solve(CameraMode.DioramaEjeDuelo, new Vec2(-1, 0), 0, new Vec2(1, 0), 0);
            // Los luchadores se cruzan: el eje se invierte.
            var after = solver.Solve(CameraMode.DioramaEjeDuelo, new Vec2(1, 0), 0, new Vec2(-1, 0), 0);
            Assert.AreEqual(before.Position.Z, after.Position.Z, 1e-3f);
            Assert.AreEqual(before.Position.X, after.Position.X, 1e-3f);
        }

        [Test]
        public void Diorama_SeAlejaConLaSeparacionDentroDeLimites()
        {
            var solver = new DuelCameraSolver();
            var near = solver.Solve(CameraMode.DioramaEjeDuelo, new Vec2(-0.5f, 0), 0, new Vec2(0.5f, 0), 0);
            var far = solver.Solve(CameraMode.DioramaEjeDuelo, new Vec2(-7, 0), 0, new Vec2(7, 0), 0);
            float dNear = Math.Abs(near.Position.Z);
            float dFar = Math.Abs(far.Position.Z);
            Assert.Greater(dFar, dNear);
            Assert.LessOrEqual(new Vec2(far.Position.X, far.Position.Z).Length, solver.Settings.DioramaMaxDistance + 0.01f);
        }

        [Test]
        public void EntradaDePantalla_DerechaEsAdelanteSiElRivalEstaALaDerecha()
        {
            DuelCameraSolver.ScreenToDuel(1f, 0f, new Vec2(1, 0), new Vec2(0, 1), new Vec2(1, 0), 0.35f, out var fwd, out var lat);
            Assert.AreEqual(1, fwd);
            Assert.AreEqual(0, lat);
            DuelCameraSolver.ScreenToDuel(1f, 0f, new Vec2(1, 0), new Vec2(0, 1), new Vec2(-1, 0), 0.35f, out fwd, out lat);
            Assert.AreEqual(-1, fwd);
            // Arriba en pantalla (hacia el fondo) es un paso lateral.
            DuelCameraSolver.ScreenToDuel(0f, 1f, new Vec2(1, 0), new Vec2(0, 1), new Vec2(1, 0), 0.35f, out fwd, out lat);
            Assert.AreEqual(0, fwd);
            Assert.AreNotEqual(0, lat);
        }
    }
}
