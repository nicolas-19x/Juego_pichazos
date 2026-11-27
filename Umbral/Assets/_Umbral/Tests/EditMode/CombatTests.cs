using NUnit.Framework;
using Umbral.Combat;
using static Umbral.Tests.SimTestUtil;

namespace Umbral.Tests
{
    public class CombatTests
    {
        [Test]
        public void Rapida_ConectaExactamenteTrasSuPreparacion()
        {
            var sim = NewFight();
            Place(sim, 1.2f);
            var rapida = sim.Fighters[0].Def.GetAction("eje_rapida");

            // Tick de la pulsación = tick 1 de la acción. Activa desde el tick Startup + 1.
            var before = Run(sim, rapida.Startup, Press(CombatButton.Rapida));
            Assert.IsFalse(Has(before, CombatEventType.HitResolved), "no debe conectar durante la preparación");

            var at = Run(sim, 1);
            Assert.IsTrue(Has(at, CombatEventType.HitResolved, HitOutcome.Hit), "debe conectar en el primer tick activo");
            Assert.AreEqual(sim.Fighters[1].Def.MaxHealth - rapida.Damage, sim.Fighters[1].Health);
        }

        [Test]
        public void Rapida_FueraDeAlcanceFallaYTieneRecuperacion()
        {
            var sim = NewFight();
            Place(sim, 4f);
            var rapida = sim.Fighters[0].Def.GetAction("eje_rapida");
            var ev = Run(sim, rapida.TotalTicks - 1, Press(CombatButton.Rapida));
            Assert.IsFalse(Has(ev, CombatEventType.HitResolved));
            Assert.AreEqual(FighterStateKind.Action, sim.Fighters[0].State, "sigue en recuperación");
            Run(sim, 1);
            Assert.AreEqual(FighterStateKind.Neutral, sim.Fighters[0].State);
        }

        [Test]
        public void Buffer_PulsacionDuranteRecuperacionSaleEnElPrimerTickLibre()
        {
            var sim = NewFight();
            Place(sim, 4f);
            var rapida = sim.Fighters[0].Def.GetAction("eje_rapida");
            Run(sim, rapida.TotalTicks - 3, Press(CombatButton.Rapida));
            Run(sim, 1, Press(CombatButton.Rapida)); // pulsada durante la recuperación (tick TotalTicks - 2)
            Run(sim, 2);                              // termina la acción en el tick TotalTicks
            Assert.AreEqual(FighterStateKind.Neutral, sim.Fighters[0].State);
            Run(sim, 1);                              // primer tick libre: sale la acción del buffer
            Assert.AreEqual(FighterStateKind.Action, sim.Fighters[0].State);
            Assert.AreEqual("eje_rapida", sim.Fighters[0].Action.Id);
            Assert.AreEqual(1, sim.Fighters[0].ActionTick);
        }

        [Test]
        public void Guardia_BloqueaSinDanioYGastaFirmeza()
        {
            var sim = NewFight();
            Place(sim, 1.2f);
            var defender = sim.Fighters[1];
            // El defensor ya está en guardia (sin pulsación reciente: no hay ventana de contra).
            defender.State = FighterStateKind.Guard;
            var fuerte = sim.Fighters[0].Def.GetAction("eje_fuerte");
            var ev = Run(sim, fuerte.Startup + 1, Press(CombatButton.Fuerte), Hold(CombatButton.Guardia));
            Assert.IsTrue(Has(ev, CombatEventType.HitResolved, HitOutcome.Blocked));
            Assert.AreEqual(defender.Def.MaxHealth, defender.Health);
            Assert.Less(defender.Firmeza, defender.Def.MaxFirmeza);
        }

        [Test]
        public void Quiebre_VenceALaGuardia()
        {
            var sim = NewFight();
            Place(sim, 1.2f);
            sim.Fighters[1].State = FighterStateKind.Guard;
            var quiebre = sim.Fighters[0].Def.GetAction("eje_quiebre");
            var ev = Run(sim, quiebre.Startup + 2, Press(CombatButton.Fuerte, forward: 1), Hold(CombatButton.Guardia));
            Assert.IsTrue(Has(ev, CombatEventType.HitResolved, HitOutcome.GuardBreak));
            Assert.AreEqual(FighterStateKind.GuardBroken, sim.Fighters[1].State);
        }

        [Test]
        public void Rapida_InterrumpeAlQuiebre()
        {
            var sim = NewFight();
            Place(sim, 1.2f);
            var ev = Run(sim, 10, Press(CombatButton.Fuerte, forward: 1), Press(CombatButton.Rapida));
            Assert.IsTrue(Has(ev, CombatEventType.HitResolved, HitOutcome.Hit));
            Assert.AreEqual(FighterStateKind.Hitstun, sim.Fighters[0].State, "el quiebre fue interrumpido");
            Assert.AreEqual(sim.Fighters[1].Def.MaxHealth, sim.Fighters[1].Health);
        }

        [Test]
        public void Contra_ConGuardiaJustoAntesDelImpacto()
        {
            var sim = NewFight();
            Place(sim, 1.2f);
            var fuerte = sim.Fighters[0].Def.GetAction("eje_fuerte");
            Run(sim, fuerte.Startup - 2, Press(CombatButton.Fuerte));
            var ev = Run(sim, 4, default, Press(CombatButton.Guardia)); // pulsación justa
            Assert.IsTrue(Has(ev, CombatEventType.HitResolved, HitOutcome.Parried));
            Assert.AreEqual(FighterStateKind.Stunned, sim.Fighters[0].State);
        }

        [Test]
        public void Contra_FallidaDejaRecuperacionPunible()
        {
            var sim = NewFight();
            Place(sim, 3f);
            Run(sim, 1, default, Press(CombatButton.Guardia));
            Run(sim, 3); // suelta la guardia enseguida sin que nada la golpee
            Assert.AreEqual(FighterStateKind.ParryRecovery, sim.Fighters[1].State);
        }

        [Test]
        public void GuardiaMantenida_NoTienePenalizacion()
        {
            var sim = NewFight();
            Place(sim, 3f);
            Run(sim, 30, default, Press(CombatButton.Guardia));
            Run(sim, 1);
            Assert.AreEqual(FighterStateKind.Neutral, sim.Fighters[1].State);
        }

        [Test]
        public void FirmezaAgotada_RompeLaGuardia()
        {
            var sim = NewFight();
            Place(sim, 1.2f);
            var defender = sim.Fighters[1];
            defender.State = FighterStateKind.Guard;
            defender.Firmeza = 5f;
            var ev = Run(sim, 15, Press(CombatButton.Fuerte), Hold(CombatButton.Guardia));
            Assert.IsTrue(Has(ev, CombatEventType.GuardBroken));
            Assert.AreEqual(FighterStateKind.GuardBroken, defender.State);
        }

        [Test]
        public void EsquivaLateral_EvitaAccionesSinRastreo()
        {
            var sim = NewFight();
            Place(sim, 1.6f);
            var fuerte = sim.Fighters[0].Def.GetAction("eje_fuerte");
            Run(sim, 1, Press(CombatButton.Fuerte));
            var ev = Run(sim, fuerte.Startup + fuerte.Active + 2, default, Press(CombatButton.Esquiva, lateral: 1));
            Assert.IsFalse(Has(ev, CombatEventType.HitResolved, HitOutcome.Hit));
            Assert.AreEqual(sim.Fighters[1].Def.MaxHealth, sim.Fighters[1].Health);
        }

        [Test]
        public void EsquivaLateral_PierdeContraRastreo()
        {
            var sim = NewFight();
            Place(sim, 1.0f);
            var giro = sim.Fighters[0].Def.GetAction("eje_giro");
            Assert.IsTrue(giro.Tracking);
            Run(sim, 1, Press(CombatButton.Poder, forward: -1));
            var ev = Run(sim, giro.Startup + giro.Active, default, Press(CombatButton.Esquiva, lateral: 1));
            Assert.IsTrue(Has(ev, CombatEventType.HitResolved, HitOutcome.Hit));
        }

        [Test]
        public void Armadura_AbsorbeUnImpactoSinInterrumpir()
        {
            var sim = NewFight(GrayboxRoster.CreateEje(), GrayboxRoster.CreateBastion());
            Place(sim, 1.3f);
            // BASTIÓN inicia Mazazo (1 armadura); EJE le golpea durante la preparación.
            Run(sim, 2, default, Press(CombatButton.Fuerte));
            var ev = Run(sim, 8, Press(CombatButton.Rapida));
            Assert.IsTrue(Has(ev, CombatEventType.HitResolved, HitOutcome.Armored));
            Assert.AreEqual(FighterStateKind.Action, sim.Fighters[1].State);
            Assert.AreEqual("bastion_fuerte", sim.Fighters[1].Action.Id);
        }

        [Test]
        public void Proyectil_ViajaYConecta()
        {
            var sim = NewFight();
            Place(sim, 5f);
            var ev = Run(sim, 60, Press(CombatButton.Poder));
            Assert.IsTrue(Has(ev, CombatEventType.ProjectileSpawned));
            Assert.IsTrue(Has(ev, CombatEventType.HitResolved, HitOutcome.Hit));
            Assert.AreEqual(0, sim.Projectiles.Count);
        }

        [Test]
        public void Proyectiles_ChocanYSeAnulan()
        {
            var sim = NewFight();
            Place(sim, 6f);
            var ev = Run(sim, 60, Press(CombatButton.Poder), Press(CombatButton.Poder));
            Assert.IsTrue(Has(ev, CombatEventType.ProjectileClash));
            Assert.AreEqual(sim.Fighters[0].Def.MaxHealth, sim.Fighters[0].Health);
            Assert.AreEqual(sim.Fighters[1].Def.MaxHealth, sim.Fighters[1].Health);
        }

        [Test]
        public void Proyectil_NoSePuedeContraSoloBloquear()
        {
            var sim = NewFight();
            Place(sim, 5f);
            sim.Fighters[1].State = FighterStateKind.Guard;
            sim.Fighters[1].ParryWindowLeft = 100;
            var ev = Run(sim, 60, Press(CombatButton.Poder), Hold(CombatButton.Guardia));
            Assert.IsTrue(Has(ev, CombatEventType.HitResolved, HitOutcome.Blocked));
            Assert.IsFalse(Has(ev, CombatEventType.HitResolved, HitOutcome.Parried));
        }

        [Test]
        public void HitStop_CongelaAAmbosLuchadores()
        {
            var sim = NewFight();
            Place(sim, 1.2f);
            var rapida = sim.Fighters[0].Def.GetAction("eje_rapida");
            Run(sim, rapida.Startup + 1, Press(CombatButton.Rapida));
            Assert.Greater(sim.HitStop, 0);
            long simTick = sim.SimTick;
            int defenderStateTick = sim.Fighters[1].StateTick;
            sim.Step(default, default);
            Assert.AreEqual(simTick, sim.SimTick);
            Assert.AreEqual(defenderStateTick, sim.Fighters[1].StateTick);
        }

        [Test]
        public void Intercambio_SimultaneoGolpeaAAmbos()
        {
            var sim = NewFight();
            Place(sim, 1.2f);
            var ev = Run(sim, 8, Press(CombatButton.Rapida), Press(CombatButton.Rapida));
            Assert.AreEqual(2, Count(ev, CombatEventType.HitResolved, HitOutcome.Hit));
        }

        [Test]
        public void Cuerpos_NoSeSolapanNiSalenDeLaArena()
        {
            var sim = NewFight();
            Place(sim, 1f);
            Run(sim, 240, new InputFrame { Forward = 1 }, new InputFrame { Forward = 1 });
            float min = sim.Fighters[0].Def.BodyRadius + sim.Fighters[1].Def.BodyRadius;
            Assert.GreaterOrEqual(sim.Distance, min - 1e-3f);

            Run(sim, 600, new InputFrame { Forward = -1 }, new InputFrame { Forward = -1 });
            foreach (var f in sim.Fighters)
            {
                Assert.LessOrEqual(f.Position.Length, sim.Rules.ArenaRadius - f.Def.BodyRadius + 1e-3f);
            }
        }

        [Test]
        public void ModoLinea_SinMovimientoLateral()
        {
            var sim = NewFight(config: new MatchConfig { AllowLateral = false });
            Place(sim, 3f);
            Run(sim, 60, new InputFrame { Lateral = 1 });
            Assert.AreEqual(0f, sim.Fighters[0].Position.Z, 1e-4f);
            Run(sim, 1, Press(CombatButton.Esquiva, lateral: 1));
            Assert.AreEqual(FighterStateKind.Backstep, sim.Fighters[0].State);
        }

        [Test]
        public void VentajaDeFrames_SeCalculaTrasUnBloqueo()
        {
            var sim = NewFight();
            Place(sim, 1.2f);
            sim.Fighters[1].State = FighterStateKind.Guard;
            var rapida = sim.Fighters[0].Def.GetAction("eje_rapida");
            Run(sim, 40, Press(CombatButton.Rapida), Hold(CombatButton.Guardia));
            Assert.IsNotNull(sim.LastAdvantage);
            // Bloqueo en el primer tick activo: ventaja = blockstun - (resto de activa + recuperación).
            int expected = rapida.Blockstun - (rapida.Active - 1 + rapida.Recovery);
            Assert.That(sim.LastAdvantage.Value, Is.InRange(expected - 1, expected + 1));
        }
    }
}
