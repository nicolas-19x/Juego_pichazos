using NUnit.Framework;
using Umbral.Combat;

namespace Umbral.Tests
{
    public class CoreTests
    {
        [Test]
        public void Clock_SesentaFramesDe60Hz_DanSesentaTicks()
        {
            var clock = new CombatClock();
            int total = 0;
            for (int i = 0; i < 60; i++) total += clock.Advance(1.0 / 60.0);
            Assert.AreEqual(60, total);
        }

        [Test]
        public void Clock_EsIndependienteDeLosFps()
        {
            foreach (int fps in new[] { 30, 75, 144, 240 })
            {
                var clock = new CombatClock();
                int total = 0;
                for (int i = 0; i < fps * 10; i++) total += clock.Advance(1.0 / fps);
                Assert.That(total, Is.InRange(599, 600), $"fps={fps}");
            }
        }

        [Test]
        public void Clock_LimitaLosTicksTrasUnParon()
        {
            var clock = new CombatClock();
            Assert.AreEqual(clock.MaxTicksPerAdvance, clock.Advance(2.0));
            Assert.AreEqual(0, clock.Advance(0.0));
        }

        [Test]
        public void Buffer_AceptaDentroDeLaVentanaYCaduca()
        {
            var buffer = new InputBuffer();
            buffer.Register(CombatButton.Rapida, 10);
            Assert.IsTrue(buffer.Has(CombatButton.Rapida, 10));
            Assert.IsTrue(buffer.Has(CombatButton.Rapida, 10 + InputBuffer.DefaultWindow));
            Assert.IsFalse(buffer.Has(CombatButton.Rapida, 11 + InputBuffer.DefaultWindow));
        }

        [Test]
        public void Buffer_CadaPulsacionSeConsumeUnaVez()
        {
            var buffer = new InputBuffer();
            buffer.Register(CombatButton.Fuerte | CombatButton.Poder, 5);
            Assert.IsTrue(buffer.HasChord(CombatButton.Fuerte, CombatButton.Poder, 6));
            buffer.Consume(CombatButton.Fuerte);
            Assert.IsFalse(buffer.Has(CombatButton.Fuerte, 6));
            Assert.IsTrue(buffer.Has(CombatButton.Poder, 6));
        }

        [Test]
        public void Roster_DefinicionesValidas()
        {
            CollectionAssert.IsEmpty(GrayboxRoster.CreateEje().Validate());
            CollectionAssert.IsEmpty(GrayboxRoster.CreateBastion().Validate());
        }

        [Test]
        public void Roster_EjeYBastionSeDiferencian()
        {
            var eje = GrayboxRoster.CreateEje();
            var bastion = GrayboxRoster.CreateBastion();
            Assert.Greater(bastion.MaxHealth, eje.MaxHealth);
            Assert.Greater(eje.WalkForward, bastion.WalkForward);
            Assert.Greater(bastion.BodyHeight, eje.BodyHeight);
            Assert.IsTrue(eje.ResolveMove(CombatButton.Poder, DirectionSlot.Neutral).IsProjectile);
            Assert.IsFalse(bastion.ResolveMove(CombatButton.Poder, DirectionSlot.Neutral).IsProjectile);
        }

        [Test]
        public void ResolveMove_SinVarianteUsaLaNeutral()
        {
            var eje = GrayboxRoster.CreateEje();
            Assert.AreEqual("eje_rapida", eje.ResolveMove(CombatButton.Rapida, DirectionSlot.Adelante).Id);
            Assert.AreEqual("eje_quiebre", eje.ResolveMove(CombatButton.Fuerte, DirectionSlot.Adelante).Id);
        }

        [Test]
        public void RotateY_CoincideConUnity()
        {
            // Unity: Quaternion.Euler(0, 90, 0) * forward = right
            var r = SimMath.RotateY(new Vec2(0f, 1f), 90f);
            Assert.AreEqual(1f, r.X, 1e-4f);
            Assert.AreEqual(0f, r.Z, 1e-4f);
        }
    }
}
