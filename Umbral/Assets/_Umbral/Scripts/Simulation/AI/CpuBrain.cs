using System;
using System.Collections.Generic;
using Umbral.Combat;

namespace Umbral.AI
{
    public enum CpuDifficulty
    {
        Facil,
        Normal,
        Dificil,
    }

    /// <summary>Comportamientos del rival en entrenamiento.</summary>
    public enum DummyMode
    {
        Cpu,
        Quieto,
        GuardiaSiempre,
        GuardiaAleatoria,
        EsquivaAleatoria,
    }

    /// <summary>
    /// Oponente CPU por máquina de decisiones. Solo ve el estado que vería un jugador
    /// (posición, estado y fase de la acción del rival) y reacciona con un retardo humano.
    /// La dificultad cambia la velocidad de reacción y la calidad de las decisiones, nunca da ventajas ocultas.
    /// </summary>
    public sealed class CpuBrain
    {
        private struct Profile
        {
            public int ReactionTicks;
            public float BlockChance;
            public float PunishChance;
            public float ComboChance;
            public float SidestepChance;
            public float ResourceChance;
        }

        private struct Scheduled
        {
            public long AtTick;
            public CombatButton Press;
            public sbyte Forward;
            public int HoldGuard;
        }

        private readonly Random _rng;
        private readonly List<Scheduled> _queue = new List<Scheduled>();
        private Profile _p;
        private CpuDifficulty _difficulty;

        private long _lastTick = -1;
        private int _holdGuard;
        private sbyte _moveForward;
        private sbyte _moveLateral;
        private int _moveTicks;
        private int _seenOpponentAction = -1;
        private int _nextThink;

        public DummyMode Mode = DummyMode.Cpu;

        public CpuBrain(CpuDifficulty difficulty = CpuDifficulty.Normal, int seed = 12345)
        {
            _rng = new Random(seed);
            Difficulty = difficulty;
        }

        public CpuDifficulty Difficulty
        {
            get => _difficulty;
            set
            {
                _difficulty = value;
                switch (value)
                {
                    case CpuDifficulty.Facil:
                        _p = new Profile { ReactionTicks = 24, BlockChance = 0.25f, PunishChance = 0.2f, ComboChance = 0.3f, SidestepChance = 0.05f, ResourceChance = 0.2f };
                        break;
                    case CpuDifficulty.Dificil:
                        _p = new Profile { ReactionTicks = 10, BlockChance = 0.75f, PunishChance = 0.85f, ComboChance = 0.9f, SidestepChance = 0.25f, ResourceChance = 0.7f };
                        break;
                    default:
                        _p = new Profile { ReactionTicks = 16, BlockChance = 0.5f, PunishChance = 0.5f, ComboChance = 0.6f, SidestepChance = 0.12f, ResourceChance = 0.45f };
                        break;
                }
            }
        }

        public void Reset()
        {
            _queue.Clear();
            _holdGuard = 0;
            _moveTicks = 0;
            _seenOpponentAction = -1;
            _lastTick = -1;
        }

        public InputFrame Think(MatchSimulation sim, int selfIndex)
        {
            var self = sim.Fighters[selfIndex];
            var opp = sim.Opponent(self);
            var frame = new InputFrame();

            if (sim.Phase != MatchPhase.Fighting)
            {
                Reset();
                return frame;
            }

            bool newTick = sim.SimTick != _lastTick;
            _lastTick = sim.SimTick;

            switch (Mode)
            {
                case DummyMode.Quieto:
                    return frame;
                case DummyMode.GuardiaSiempre:
                    frame.Held = CombatButton.Guardia;
                    return frame;
                case DummyMode.GuardiaAleatoria:
                    if (newTick && _rng.NextDouble() < 0.02) _holdGuard = _holdGuard > 0 ? 0 : 60 + _rng.Next(90);
                    if (_holdGuard > 0) { frame.Held = CombatButton.Guardia; if (newTick) _holdGuard--; }
                    return frame;
                case DummyMode.EsquivaAleatoria:
                    if (newTick && opp.State == FighterStateKind.Action && opp.ActionTick == 2 && _rng.NextDouble() < 0.5)
                    {
                        frame.Pressed = CombatButton.Esquiva;
                        frame.Lateral = (sbyte)(_rng.Next(2) == 0 ? 1 : -1);
                    }
                    return frame;
            }

            if (newTick) Plan(sim, self, opp);

            // Ejecuta lo programado cuyo momento ha llegado.
            if (newTick)
            {
                for (int i = _queue.Count - 1; i >= 0; i--)
                {
                    var s = _queue[i];
                    if (s.AtTick > sim.SimTick) continue;
                    frame.Pressed |= s.Press;
                    if (s.Forward != 0) frame.Forward = s.Forward;
                    if (s.HoldGuard > 0) _holdGuard = Math.Max(_holdGuard, s.HoldGuard);
                    _queue.RemoveAt(i);
                }
            }

            if (_holdGuard > 0)
            {
                frame.Held |= CombatButton.Guardia;
                if (newTick) _holdGuard--;
            }
            else if (_moveTicks > 0)
            {
                if (frame.Forward == 0) frame.Forward = _moveForward;
                frame.Lateral = _moveLateral;
                if (newTick) _moveTicks--;
            }

            return frame;
        }

        private void Schedule(long tick, CombatButton press, sbyte forward = 0, int holdGuard = 0)
        {
            _queue.Add(new Scheduled { AtTick = tick, Press = press, Forward = forward, HoldGuard = holdGuard });
        }

        private bool Chance(float p) => _rng.NextDouble() < p;

        private int Jitter() => _rng.Next(0, 5);

        private static float ThreatRange(CharacterDefinition def)
        {
            float best = 1.5f;
            foreach (var a in def.Actions)
            {
                if (!a.HasHitbox || a.Role != SystemRole.Ninguno) continue;
                float r = a.Reach + a.HitRadius + a.LungeDistance;
                if (r > best) best = r;
            }
            return best;
        }

        private static float PreferredDistance(CharacterDefinition def) =>
            def.ResolveMove(CombatButton.Poder, DirectionSlot.Neutral)?.IsProjectile == true ? 2.8f : 1.5f;

        private void Plan(MatchSimulation sim, Fighter self, Fighter opp)
        {
            long now = sim.SimTick;
            float dist = sim.Distance;
            int react = _p.ReactionTicks + Jitter();

            // 1) Reacción a una acción nueva del rival (la "ve" con retardo).
            if (opp.State == FighterStateKind.Action && opp.Action != null && opp.ActionInstance != _seenOpponentAction)
            {
                _seenOpponentAction = opp.ActionInstance;
                var a = opp.Action;
                float reach = a.Reach + a.HitRadius + a.LungeDistance + self.Def.BodyRadius + 0.3f;
                int remainingStartup = a.Startup - opp.ActionTick;
                bool threatened = a.IsProjectile || dist <= reach;

                if (threatened && self.IsActionable)
                {
                    if (a.IsBreak && remainingStartup > react && dist < 1.8f)
                    {
                        // Lectura: el quiebre vence a la guardia, así que se interrumpe con una acción rápida.
                        Schedule(now + react, CombatButton.Rapida);
                    }
                    else if (a.IsBreak)
                    {
                        Schedule(now + react, CombatButton.Esquiva);
                    }
                    else if (Chance(_p.SidestepChance) && sim.Config.AllowLateral && !a.Tracking)
                    {
                        Schedule(now + Math.Max(1, react - 4), CombatButton.Esquiva);
                        _moveLateral = (sbyte)(_rng.Next(2) == 0 ? 1 : -1);
                        _moveTicks = 4;
                        _moveForward = 0;
                    }
                    else if (Chance(_p.BlockChance))
                    {
                        Schedule(now + react, CombatButton.None, 0, a.TotalTicks + 6);
                    }
                }
            }

            if (_nextThink > 0) { _nextThink--; return; }
            _nextThink = 2 + _rng.Next(4);

            // 2) Liberación si está recibiendo un combo largo.
            if (self.IsUnderPressure && self.ComboHits >= 3 && !self.LiberationUsed &&
                self.Energy >= sim.Rules.LiberationCost && Chance(_p.ResourceChance * 0.5f))
            {
                Schedule(now + react, CombatButton.Guardia | CombatButton.Esquiva);
                return;
            }

            // 3) Continuar combo propio.
            if (self.State == FighterStateKind.Action && self.ActionConnected && Chance(_p.ComboChance))
            {
                var next = self.Action.CancelInto.Count > 0 ? self.Action.CancelInto[_rng.Next(self.Action.CancelInto.Count)] : null;
                if (next != null)
                {
                    sbyte fwd = next.AnyDirection ? (sbyte)0 : (next.Direction == DirectionSlot.Adelante ? (sbyte)1 : (sbyte)-1);
                    Schedule(now + 1, next.Button, fwd);
                }
                if (self.ResonanceActive && Chance(0.3f)) Schedule(now + 1, CombatButton.Fuerte | CombatButton.Poder);
                return;
            }

            if (!self.IsActionable || _holdGuard > 0) return;

            // 4) Castigo: el rival está en recuperación o aturdido.
            bool oppPunishable =
                (opp.State == FighterStateKind.Action && opp.Action != null && opp.ActionTick > opp.Action.LastActiveTick) ||
                opp.State == FighterStateKind.ParryRecovery || opp.State == FighterStateKind.Stunned ||
                opp.State == FighterStateKind.GuardBroken;
            if (oppPunishable && dist < 2.0f && Chance(_p.PunishChance))
            {
                Schedule(now + react / 2, dist < 1.4f ? CombatButton.Rapida : CombatButton.Fuerte);
                return;
            }

            // 5) Recursos: Resonancia y Definitiva.
            if (!self.ResonanceUsed && self.Energy >= 100 && opp.IsActionable && Chance(_p.ResourceChance * 0.15f))
            {
                Schedule(now + 1, CombatButton.Fuerte | CombatButton.Poder);
                return;
            }
            if (self.ResonanceActive && dist < 1.9f && Chance(_p.ResourceChance * 0.5f))
            {
                Schedule(now + 1, CombatButton.Fuerte | CombatButton.Poder);
                return;
            }

            // 6) Neutral: espaciado y ofensiva.
            float preferred = PreferredDistance(self.Def);
            float threat = ThreatRange(opp.Def);

            if (dist > preferred + 0.6f)
            {
                if (preferred > 2f && dist > 3f && Chance(0.25f))
                {
                    Schedule(now + 1, CombatButton.Poder);
                }
                else if (dist > 3.5f && Chance(0.12f))
                {
                    Schedule(now + 1, CombatButton.Poder, 1); // acción de acercamiento (entrada arriesgada a Resonancia)
                }
                else
                {
                    _moveForward = 1;
                    _moveLateral = 0;
                    _moveTicks = 8 + _rng.Next(10);
                }
                return;
            }

            if (dist <= 1.7f)
            {
                double roll = _rng.NextDouble();
                if (opp.State == FighterStateKind.Guard && roll < 0.35) Schedule(now + 1, CombatButton.Fuerte, 1); // quiebre contra guardia
                else if (roll < 0.45) Schedule(now + 1, CombatButton.Rapida);
                else if (roll < 0.6) Schedule(now + 1, CombatButton.Fuerte);
                else if (roll < 0.7) Schedule(now + 1, CombatButton.Fuerte, -1);
                else if (roll < 0.8) Schedule(now + 1, CombatButton.Poder, -1);
                else if (roll < 0.9) Schedule(now + 1, CombatButton.None, 0, 20 + _rng.Next(20));
                else { _moveForward = -1; _moveTicks = 10; }
                return;
            }

            // Distancia media: tantear.
            if (dist < threat && Chance(0.3f))
            {
                Schedule(now + 1, CombatButton.None, 0, 15 + _rng.Next(15));
            }
            else
            {
                _moveForward = Chance(0.7f) ? (sbyte)1 : (sbyte)-1;
                _moveLateral = sim.Config.AllowLateral && Chance(0.2f) ? (sbyte)(_rng.Next(2) == 0 ? 1 : -1) : (sbyte)0;
                _moveTicks = 6 + _rng.Next(10);
            }
        }
    }
}
