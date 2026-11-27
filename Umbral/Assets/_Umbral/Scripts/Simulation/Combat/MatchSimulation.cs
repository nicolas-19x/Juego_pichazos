using System;
using System.Collections.Generic;

namespace Umbral.Combat
{
    public enum MatchPhase
    {
        RoundIntro,
        Fighting,
        RoundOver,
        MatchOver,
    }

    /// <summary>
    /// Simulación de una partida 1 contra 1. C# puro: avanza por ticks fijos y es la única autoridad
    /// sobre ventanas, impactos, recursos y rondas. La presentación (animación, VFX, sonido, cámara)
    /// solo lee el estado y los eventos que emite.
    /// </summary>
    public sealed class MatchSimulation
    {
        private const float Dt = CombatClock.TickSeconds;

        private static readonly CombatButton[] AttackPriority = { CombatButton.Poder, CombatButton.Fuerte, CombatButton.Rapida };

        public readonly MatchConfig Config;
        public CombatRules Rules => Config.Rules;

        public readonly Fighter[] Fighters = new Fighter[2];
        public readonly List<Projectile> Projectiles = new List<Projectile>();
        public readonly List<CombatEvent> Events = new List<CombatEvent>();
        public readonly CombatTelemetry Telemetry = new CombatTelemetry();

        /// <summary>Ticks totales (incluye pausas de impacto e intermedios).</summary>
        public long Tick { get; private set; }

        /// <summary>Ticks de combate efectivos (no avanza durante el hit stop): base del buffer de entradas.</summary>
        public long SimTick { get; private set; }

        public MatchPhase Phase { get; private set; }
        public int RoundNumber { get; private set; }
        public int RoundTicksLeft { get; private set; }
        public int RoundElapsedTicks { get; private set; }
        public int HitStop { get; private set; }
        public int MatchWinner { get; private set; } = -1;

        // Ventaja tras la última interacción (positivo = ventaja del atacante)
        public int? LastAdvantage { get; private set; }
        public string LastAdvantageAction { get; private set; }
        public int LastAdvantageAttacker { get; private set; } = -1;

        private int _phaseTimer;
        private int _nextProjectileId;
        private bool _advTracking;
        private int _advAttacker;
        private long? _advAttackerFree;
        private long? _advDefenderFree;
        private string _advAction;

        private readonly List<PendingHit> _pending = new List<PendingHit>();

        private struct PendingHit
        {
            public int Attacker;
            public ActionDefinition Action;
            public HitOutcome Outcome;
            public Vec3 Point;
            public int HitIndex;
            public Projectile Projectile;
        }

        public MatchSimulation(CharacterDefinition p1, CharacterDefinition p2, MatchConfig config = null)
        {
            Config = config ?? new MatchConfig();
            Fighters[0] = new Fighter(0, p1);
            Fighters[1] = new Fighter(1, p2);
            RoundNumber = 0;
            StartRound();
        }

        public Fighter Opponent(Fighter f) => Fighters[1 - f.Index];

        public float Distance => Vec2.Distance(Fighters[0].Position, Fighters[1].Position);

        // ------------------------------------------------------------------ Ciclo principal

        public void Step(InputFrame input0, InputFrame input1)
        {
            Events.Clear();
            Tick++;

            Fighters[0].Buffer.Register(input0.Pressed, SimTick + 1);
            Fighters[1].Buffer.Register(input1.Pressed, SimTick + 1);
            Fighters[0].LastInput = input0;
            Fighters[1].LastInput = input1;

            switch (Phase)
            {
                case MatchPhase.MatchOver:
                    return;
                case MatchPhase.RoundIntro:
                    if (--_phaseTimer <= 0)
                    {
                        Phase = MatchPhase.Fighting;
                        Fighters[0].Buffer.Clear();
                        Fighters[1].Buffer.Clear();
                        Emit(new CombatEvent { Type = CombatEventType.FightStarted, Attacker = -1, Defender = -1 });
                    }
                    return;
                case MatchPhase.RoundOver:
                    // Los luchadores terminan sus animaciones (caídas, recuperación) pero no hay combate.
                    AdvanceFighter(Fighters[0]);
                    AdvanceFighter(Fighters[1]);
                    ClampToArena(Fighters[0]);
                    ClampToArena(Fighters[1]);
                    if (--_phaseTimer <= 0)
                    {
                        if (MatchWinner >= 0 || RoundNumber >= Rules.MaxRounds)
                        {
                            Phase = MatchPhase.MatchOver;
                            Emit(new CombatEvent { Type = CombatEventType.MatchEnded, Attacker = -1, Defender = -1, Winner = MatchWinner });
                        }
                        else
                        {
                            StartRound();
                        }
                    }
                    return;
            }

            if (HitStop > 0)
            {
                HitStop--;
                return;
            }

            SimTick++;
            if (!Config.TrainingMode) RoundTicksLeft--;
            RoundElapsedTicks++;

            UpdateFacing(Fighters[0]);
            UpdateFacing(Fighters[1]);

            Decide(Fighters[0], input0);
            Decide(Fighters[1], input1);

            AdvanceFighter(Fighters[0]);
            AdvanceFighter(Fighters[1]);
            AdvanceProjectiles();

            ResolveCombat();

            SeparateBodies();
            ClampToArena(Fighters[0]);
            ClampToArena(Fighters[1]);

            UpdateResources(Fighters[0]);
            UpdateResources(Fighters[1]);
            UpdateComboCap(Fighters[0]);
            UpdateComboCap(Fighters[1]);
            UpdateAdvantage();
            UpdateTraining();

            CheckRoundEnd();
        }

        // ------------------------------------------------------------------ Ronda

        private void StartRound()
        {
            RoundNumber++;
            RoundTicksLeft = Rules.RoundTicks;
            RoundElapsedTicks = 0;
            HitStop = 0;
            Projectiles.Clear();
            _advTracking = false;

            float half = Rules.StartSeparation * 0.5f;
            ResetFighter(Fighters[0], new Vec2(-half, 0f));
            ResetFighter(Fighters[1], new Vec2(half, 0f));

            Phase = MatchPhase.RoundIntro;
            _phaseTimer = Rules.RoundIntroTicks;
            Emit(new CombatEvent { Type = CombatEventType.RoundStarted, Attacker = -1, Defender = -1 });
        }

        private void ResetFighter(Fighter f, Vec2 position)
        {
            f.Position = position;
            f.Height = 0f;
            f.VerticalVelocity = 0f;
            f.Facing = new Vec2(position.X < 0 ? 1f : -1f, 0f);
            f.Health = f.Def.MaxHealth;
            f.Grieta = 0;
            f.Firmeza = f.Def.MaxFirmeza;
            // La energía se conserva entre rondas (decisión de graybox; ver COMBAT_DESIGN.md).
            f.ResonanceActive = false;
            f.ResonanceTicksLeft = 0;
            f.ResonanceUsed = false;
            f.LiberationUsed = false;
            f.PushTicks = 0;
            f.InvulnTicks = 0;
            f.Buffer.Clear();
            ToNeutral(f);
        }

        /// <summary>Recoloca a los luchadores sin cambiar de ronda (entrenamiento o cambio de cámara).</summary>
        public void ResetPositions()
        {
            float half = Rules.StartSeparation * 0.5f;
            foreach (var f in Fighters)
            {
                var hp = f.Health;
                var energy = f.Energy;
                ResetFighter(f, new Vec2(f.Index == 0 ? -half : half, 0f));
                if (Config.TrainingMode)
                {
                    f.Health = f.Def.MaxHealth;
                }
                else
                {
                    f.Health = hp;
                }
                f.Energy = energy;
            }
            Projectiles.Clear();
            HitStop = 0;
            if (Phase == MatchPhase.RoundIntro) return;
            Phase = MatchPhase.Fighting;
        }

        /// <summary>Reinicia la partida completa.</summary>
        public void RestartMatch()
        {
            foreach (var f in Fighters)
            {
                f.Wins = 0;
                f.Energy = 0;
            }
            MatchWinner = -1;
            RoundNumber = 0;
            StartRound();
        }

        private void CheckRoundEnd()
        {
            if (Phase != MatchPhase.Fighting) return;
            var a = Fighters[0];
            var b = Fighters[1];

            bool ko = a.Health <= 0 || b.Health <= 0;
            bool timeout = RoundTicksLeft <= 0;
            if (!ko && !timeout) return;

            int winner;
            if (ko)
            {
                if (a.Health <= 0 && b.Health <= 0) winner = -1;
                else winner = a.Health <= 0 ? 1 : 0;
                if (a.Health <= 0) SetKO(a);
                if (b.Health <= 0) SetKO(b);
            }
            else
            {
                float ra = a.HealthRatio;
                float rb = b.HealthRatio;
                winner = Math.Abs(ra - rb) < 1e-4f ? -1 : (ra > rb ? 0 : 1);
            }

            if (winner >= 0)
            {
                Fighters[winner].Wins++;
                if (Fighters[winner].Wins >= Rules.RoundsToWin) MatchWinner = winner;
            }

            Phase = MatchPhase.RoundOver;
            _phaseTimer = Rules.IntermissionTicks;
            Emit(new CombatEvent { Type = CombatEventType.RoundEnded, Attacker = -1, Defender = -1, Winner = winner });
        }

        private static void SetKO(Fighter f)
        {
            f.Health = 0;
            f.Action = null;
            if (f.State != FighterStateKind.Airborne)
            {
                f.State = FighterStateKind.KO;
                f.StateTick = 0;
            }
        }

        // ------------------------------------------------------------------ Decisión (entrada → estado)

        private static DirectionSlot DirectionOf(InputFrame input) =>
            input.Forward > 0 ? DirectionSlot.Adelante : (input.Forward < 0 ? DirectionSlot.Atras : DirectionSlot.Neutral);

        private void Decide(Fighter f, InputFrame input)
        {
            long t = SimTick;
            var dir = DirectionOf(input);

            // Liberación: escape de presión, una vez por ronda y con coste.
            if (f.IsUnderPressure && !f.LiberationUsed && f.Energy >= Rules.LiberationCost &&
                f.Buffer.HasChord(CombatButton.Guardia, CombatButton.Esquiva, t))
            {
                f.Buffer.Consume(CombatButton.Guardia | CombatButton.Esquiva);
                DoLiberation(f);
                return;
            }

            if (f.State == FighterStateKind.Action)
            {
                if (TryChordUpgrade(f)) return;
                TryCancel(f, dir);
                return;
            }

            if (!f.IsActionable) return;

            // 1) Acordes de sistema: Fuerte+Poder (Resonancia / Descarga / Definitiva) y Poder+Esquiva (Impulso).
            if (f.Buffer.HasChord(CombatButton.Fuerte, CombatButton.Poder, t))
            {
                var chord = ChordAction(f);
                if (chord != null)
                {
                    f.Buffer.Consume(CombatButton.Fuerte | CombatButton.Poder);
                    StartAction(f, chord, chain: false);
                    return;
                }
            }
            if (f.ResonanceActive && f.Buffer.HasChord(CombatButton.Poder, CombatButton.Esquiva, t))
            {
                var impulso = f.Def.GetAction(f.Def.ImpulsoId);
                if (impulso != null)
                {
                    f.Buffer.Consume(CombatButton.Poder | CombatButton.Esquiva);
                    StartAction(f, impulso, chain: false);
                    return;
                }
            }

            // 2) Ataques por prioridad: Poder > Fuerte > Rápida.
            foreach (var b in AttackPriority)
            {
                if (!f.Buffer.Has(b, t)) continue;
                var action = f.Def.ResolveMove(b, dir);
                if (action == null || f.Energy < action.EnergyCost) continue;
                f.Buffer.Consume(b);
                StartAction(f, action, chain: false);
                return;
            }

            // 3) Esquiva.
            if (f.Buffer.Has(CombatButton.Esquiva, t))
            {
                f.Buffer.Consume(CombatButton.Esquiva);
                if (Config.AllowLateral && input.Lateral != 0) StartDodge(f, input.Lateral);
                else StartBackstep(f);
                return;
            }

            // 4) Guardia (mantener) y contra (pulsar justo antes del impacto).
            bool guardPressed = f.Buffer.Has(CombatButton.Guardia, t);
            if (input.IsHeld(CombatButton.Guardia) || guardPressed)
            {
                if (f.State != FighterStateKind.Guard)
                {
                    f.State = FighterStateKind.Guard;
                    f.StateTick = 0;
                }
                if (guardPressed)
                {
                    f.Buffer.Consume(CombatButton.Guardia);
                    f.ParryWindowLeft = ParryWindow(f);
                    f.GuardPressTick = t;
                    f.GuardInteracted = false;
                }
                return;
            }

            if (f.State == FighterStateKind.Guard) ExitGuard(f);
        }

        private int ParryWindow(Fighter f) =>
            f.Def.ParryWindow + (f.ResonanceActive && f.Def.Trait == ResonanceTrait.ContrasAmplias ? Rules.ParryWindowResonanceBonus : 0);

        private void ExitGuard(Fighter f)
        {
            f.ParryWindowLeft = 0;
            bool tapped = SimTick - f.GuardPressTick < Rules.ParryTapThreshold;
            if (tapped && !f.GuardInteracted)
            {
                SetTimedState(f, FighterStateKind.ParryRecovery, f.Def.ParryWhiffRecovery);
            }
            else
            {
                ToNeutral(f);
            }
        }

        private ActionDefinition ChordAction(Fighter f)
        {
            if (f.ResonanceActive)
            {
                var definitiva = f.Def.GetAction(f.Def.DefinitivaId);
                if (definitiva != null && f.Energy >= definitiva.EnergyCost) return definitiva;
                return f.Def.GetAction(f.Def.DescargaId);
            }
            if (!f.ResonanceUsed) return f.Def.GetAction(f.Def.ResonanceActivationId);
            return null;
        }

        /// <summary>Si el segundo botón del acorde llega un par de ticks tarde, la acción se convierte en el acorde.</summary>
        private bool TryChordUpgrade(Fighter f)
        {
            if (f.Action == null || f.Action.Role != SystemRole.Ninguno) return false;
            if (f.ActionTick > Rules.ChordLeniencyTicks || f.ChainUsed.Count > 1) return false;
            long t = SimTick;

            if (f.Buffer.HasChord(CombatButton.Fuerte, CombatButton.Poder, t) ||
                (IsFromButton(f, CombatButton.Fuerte) && f.Buffer.Has(CombatButton.Poder, t)) ||
                (IsFromButton(f, CombatButton.Poder) && f.Buffer.Has(CombatButton.Fuerte, t)))
            {
                var chord = ChordAction(f);
                if (chord != null)
                {
                    f.Buffer.Consume(CombatButton.Fuerte | CombatButton.Poder);
                    f.Energy = Math.Min(Rules.MaxEnergy, f.Energy + f.Action.EnergyCost); // devuelve el coste de la acción sustituida
                    StartAction(f, chord, chain: false);
                    return true;
                }
            }
            return false;
        }

        private static bool IsFromButton(Fighter f, CombatButton button)
        {
            foreach (var m in f.Def.Moves)
            {
                if (m.Button == button && m.ActionId == f.Action.Id) return true;
            }
            return false;
        }

        private void TryCancel(Fighter f, DirectionSlot dir)
        {
            var a = f.Action;
            if (a == null || !f.ActionConnected) return;
            if (f.ActionTick < a.FirstActiveTick || f.ActionTick > a.LastActiveTick + a.CancelGrace) return;
            long t = SimTick;

            // Durante la Resonancia, cualquier acción que conecte puede cancelarse en Descarga/Definitiva.
            if (f.ResonanceActive && a.Role == SystemRole.Ninguno && f.Buffer.HasChord(CombatButton.Fuerte, CombatButton.Poder, t))
            {
                var chord = ChordAction(f);
                if (chord != null)
                {
                    f.Buffer.Consume(CombatButton.Fuerte | CombatButton.Poder);
                    StartAction(f, chord, chain: true);
                    return;
                }
            }

            foreach (var b in AttackPriority)
            {
                if (!f.Buffer.Has(b, t)) continue;
                var target = FindRoute(f, a, b, dir, specificOnly: true) ?? FindRoute(f, a, b, dir, specificOnly: false);
                if (target == null) continue;
                f.Buffer.Consume(b);
                StartAction(f, target, chain: true);
                return;
            }
        }

        private static ActionDefinition FindRoute(Fighter f, ActionDefinition from, CombatButton b, DirectionSlot dir, bool specificOnly)
        {
            foreach (var r in from.CancelInto)
            {
                if (r.Button != b) continue;
                if (specificOnly ? (r.AnyDirection || r.Direction != dir) : !r.AnyDirection) continue;
                var target = f.Def.GetAction(r.ActionId);
                if (target == null) continue;
                if (f.ChainUsed.Contains(target.Id)) continue;   // la misma acción no se repite en una cadena
                if (f.Energy < target.EnergyCost) continue;
                return target;
            }
            return null;
        }

        private void StartAction(Fighter f, ActionDefinition a, bool chain)
        {
            if (!chain) f.ChainUsed.Clear();
            f.ChainUsed.Add(a.Id);

            f.State = FighterStateKind.Action;
            f.StateTick = 0;
            f.Action = a;
            f.ActionTick = 0;
            f.ActionInstance++;
            f.ActionConnected = false;
            f.HitMask = 0;
            f.DodgeEventSent = false;
            f.ParryWindowLeft = 0;

            int armor = a.ArmorHits;
            if (f.ResonanceActive && f.Def.Trait == ResonanceTrait.ArmaduraPesada &&
                (a.Family == ActionFamily.Impacto || a.Family == ActionFamily.Comprometida))
            {
                armor += 1;
            }
            f.ArmorLeft = armor;

            if (!Config.TrainingInfiniteEnergy) f.Energy -= a.EnergyCost;
            f.Energy = SimMath.Clamp(f.Energy + Rules.EnergyPerActionStart, 0, Rules.MaxEnergy);

            switch (a.Role)
            {
                case SystemRole.ResonanciaSegura:
                    f.ResonanceUsed = true;
                    break;
                case SystemRole.Descarga:
                case SystemRole.Definitiva:
                case SystemRole.Impulso:
                    EndResonance(f);
                    break;
            }

            Emit(new CombatEvent
            {
                Type = CombatEventType.ActionStarted, Attacker = f.Index, Defender = 1 - f.Index,
                ActionId = a.Id, Intensity = a.Intensity,
            });
        }

        private void StartDodge(Fighter f, sbyte lateral)
        {
            SetTimedState(f, FighterStateKind.Dodge, f.Def.DodgeTicks);
            f.DodgeDirection = lateral;
        }

        private void StartBackstep(Fighter f)
        {
            SetTimedState(f, FighterStateKind.Backstep, f.Def.BackstepTicks);
        }

        private void DoLiberation(Fighter f)
        {
            var o = Opponent(f);
            if (!Config.TrainingInfiniteEnergy) f.Energy -= Rules.LiberationCost;
            f.LiberationUsed = true;
            f.Height = 0f;
            f.VerticalVelocity = 0f;
            ToNeutral(f);
            f.InvulnTicks = Rules.LiberationInvuln;

            // El rival es repelido sin daño y pierde su acción.
            o.Action = null;
            SetTimedState(o, FighterStateKind.Stunned, Rules.LiberationStun);
            var away = (o.Position - f.Position).Normalized;
            if (away.SqrLength < 1e-6f) away = f.Facing;
            ApplyPush(o, away, Rules.LiberationPushDistance);

            Emit(new CombatEvent
            {
                Type = CombatEventType.Liberation, Attacker = f.Index, Defender = o.Index,
                Point = Vec3.FromGround(f.Position, 1f), Direction = away,
            });
        }

        // ------------------------------------------------------------------ Avance de estados

        private void UpdateFacing(Fighter f)
        {
            if (f.State == FighterStateKind.Action && f.Action != null &&
                (!f.Action.Tracking || f.ActionTick > f.Action.LastActiveTick))
            {
                return; // orientación bloqueada durante acciones sin rastreo
            }
            if (f.State == FighterStateKind.Dodge || f.State == FighterStateKind.KO) return;

            var to = Opponent(f).Position - f.Position;
            if (to.SqrLength > 1e-6f) f.Facing = to.Normalized;
        }

        private void AdvanceFighter(Fighter f)
        {
            if (f.InvulnTicks > 0 && !f.ComboCapped) f.InvulnTicks--;
            if (f.ParryWindowLeft > 0) f.ParryWindowLeft--;

            switch (f.State)
            {
                case FighterStateKind.Neutral:
                    Walk(f, f.LastInput);
                    break;

                case FighterStateKind.Guard:
                    f.StateTick++;
                    break;

                case FighterStateKind.Action:
                    AdvanceAction(f);
                    break;

                case FighterStateKind.Hitstun:
                case FighterStateKind.ParryRecovery:
                case FighterStateKind.Stunned:
                case FighterStateKind.GuardBroken:
                    if (++f.StateTick >= f.StateDuration) ToNeutral(f);
                    break;

                case FighterStateKind.Blockstun:
                    if (++f.StateTick >= f.StateDuration)
                    {
                        if (f.LastInput.IsHeld(CombatButton.Guardia))
                        {
                            f.State = FighterStateKind.Guard;
                            f.StateTick = 0;
                        }
                        else
                        {
                            ToNeutral(f);
                        }
                    }
                    break;

                case FighterStateKind.Airborne:
                {
                    float g = Rules.Gravity * f.Def.Weight * (1f + Rules.GravityPerComboHit * f.ComboHits);
                    f.VerticalVelocity -= g * Dt;
                    f.Height += f.VerticalVelocity * Dt;
                    if (f.Height <= 0f && f.VerticalVelocity < 0f)
                    {
                        f.Height = 0f;
                        f.VerticalVelocity = 0f;
                        if (f.Health <= 0)
                        {
                            f.State = FighterStateKind.KO;
                            f.StateTick = 0;
                        }
                        else
                        {
                            SetTimedState(f, FighterStateKind.Knockdown, Rules.KnockdownTicks);
                            Emit(new CombatEvent
                            {
                                Type = CombatEventType.Knockdown, Attacker = 1 - f.Index, Defender = f.Index,
                                Point = Vec3.FromGround(f.Position, 0f), ComboHits = f.ComboHits,
                            });
                        }
                    }
                    break;
                }

                case FighterStateKind.Knockdown:
                    if (++f.StateTick >= f.StateDuration) SetTimedState(f, FighterStateKind.GetUp, Rules.GetUpTicks);
                    break;

                case FighterStateKind.GetUp:
                    if (++f.StateTick >= f.StateDuration) ToNeutral(f);
                    break;

                case FighterStateKind.Dodge:
                {
                    f.StateTick++;
                    int moveTicks = Math.Max(1, f.Def.DodgeTicks - 6);
                    if (f.StateTick <= moveTicks)
                    {
                        // El paso lateral rodea al rival: se mueve en la perpendicular de la orientación.
                        var side = f.Facing.PerpLeft * f.DodgeDirection;
                        f.Position += side * (f.Def.DodgeDistance / moveTicks);
                    }
                    if (f.StateTick >= f.StateDuration) ToNeutral(f);
                    break;
                }

                case FighterStateKind.Backstep:
                {
                    f.StateTick++;
                    int moveTicks = Math.Max(1, f.Def.BackstepTicks - 6);
                    if (f.StateTick <= moveTicks) f.Position += f.Facing * (-f.Def.BackstepDistance / moveTicks);
                    if (f.StateTick >= f.StateDuration) ToNeutral(f);
                    break;
                }

                case FighterStateKind.KO:
                    f.StateTick++;
                    break;
            }

            if (f.PushTicks > 0)
            {
                f.Position += f.PushVelocity * Dt;
                f.PushTicks--;
            }
        }

        private void Walk(Fighter f, InputFrame input)
        {
            var move = Vec2.Zero;
            if (input.Forward > 0) move += f.Facing * (f.Def.WalkForward * Dt);
            else if (input.Forward < 0) move += f.Facing * (-f.Def.WalkBack * Dt);
            if (Config.AllowLateral && input.Lateral != 0) move += f.Facing.PerpLeft * (f.Def.SideWalk * Dt * input.Lateral);
            f.Position += move;
        }

        private void AdvanceAction(Fighter f)
        {
            var a = f.Action;
            f.ActionTick++;
            f.StateTick++;

            if (a.LungeDistance > 0f && f.ActionTick <= a.LastActiveTick)
            {
                f.Position += f.Facing * (a.LungeDistance / Math.Max(1, a.Startup + a.Active));
            }
            if (a.MoveDistance > 0f && a.IsActiveAt(f.ActionTick))
            {
                f.Position += f.Facing * (a.MoveDistance / Math.Max(1, a.Active));
            }

            if (f.ActionTick == a.FirstActiveTick)
            {
                if (a.Role == SystemRole.ResonanciaSegura) StartResonance(f, risky: false);
                if (a.IsProjectile) SpawnProjectile(f, a);
            }

            if (f.ActionTick >= a.TotalTicks) ToNeutral(f);
        }

        private void SetTimedState(Fighter f, FighterStateKind state, int duration)
        {
            f.State = state;
            f.StateTick = 0;
            f.StateDuration = Math.Max(1, duration);
            f.Action = null;
        }

        private void ToNeutral(Fighter f)
        {
            f.State = FighterStateKind.Neutral;
            f.StateTick = 0;
            f.StateDuration = 0;
            f.Action = null;
            f.ActionTick = 0;
            f.ArmorLeft = 0;
            f.ParryWindowLeft = 0;
            // Al recuperar el control termina cualquier combo recibido.
            if (f.ComboCapped) f.InvulnTicks = Math.Min(f.InvulnTicks, 12);
            f.ComboHits = 0;
            f.ComboLaunches = 0;
            f.ComboTicks = 0;
            f.ComboDamage = 0;
            f.ComboCapped = false;
        }

        // ------------------------------------------------------------------ Proyectiles

        private void SpawnProjectile(Fighter f, ActionDefinition a)
        {
            var spec = a.Projectile;
            var p = new Projectile
            {
                Id = ++_nextProjectileId,
                Owner = f.Index,
                Action = a,
                Position = f.Position + f.Facing * (f.Def.BodyRadius + spec.SpawnForward),
                Velocity = f.Facing * spec.Speed,
                Height = spec.Height,
                Radius = spec.Radius,
                TicksLeft = spec.LifetimeTicks,
            };
            Projectiles.Add(p);
            Emit(new CombatEvent
            {
                Type = CombatEventType.ProjectileSpawned, Attacker = f.Index, Defender = 1 - f.Index, ActionId = a.Id,
                Point = Vec3.FromGround(p.Position, p.Height), Direction = f.Facing, FromProjectile = true,
            });
        }

        private void AdvanceProjectiles()
        {
            float limit = Rules.ArenaRadius + 1f;
            foreach (var p in Projectiles)
            {
                p.Position += p.Velocity * Dt;
                if (--p.TicksLeft <= 0 || p.Position.Length > limit) p.Dead = true;
            }

            // Choque de proyectiles de distinto dueño: ambos desaparecen.
            for (int i = 0; i < Projectiles.Count; i++)
            {
                var a = Projectiles[i];
                if (a.Dead) continue;
                for (int j = i + 1; j < Projectiles.Count; j++)
                {
                    var b = Projectiles[j];
                    if (b.Dead || b.Owner == a.Owner) continue;
                    if (Vec2.Distance(a.Position, b.Position) <= a.Radius + b.Radius)
                    {
                        a.Dead = true;
                        b.Dead = true;
                        var mid = (a.Position + b.Position) * 0.5f;
                        Emit(new CombatEvent
                        {
                            Type = CombatEventType.ProjectileClash, Attacker = a.Owner, Defender = b.Owner,
                            Point = Vec3.FromGround(mid, (a.Height + b.Height) * 0.5f), FromProjectile = true,
                        });
                        break;
                    }
                }
            }
            Projectiles.RemoveAll(p => p.Dead);
        }

        // ------------------------------------------------------------------ Resolución de impactos

        private void ResolveCombat()
        {
            _pending.Clear();

            // 1) Se evalúan todos los impactos con el estado previo (permite intercambios simultáneos).
            foreach (var att in Fighters)
            {
                if (att.State != FighterStateKind.Action || att.Action == null || !att.Action.HasHitbox) continue;
                var a = att.Action;
                int hitIndex = a.HitIndexAt(att.ActionTick);
                if (hitIndex < 0 || (att.HitMask & (1 << hitIndex)) != 0) continue;

                var def = Opponent(att);
                var center = att.Position + att.Facing * a.Reach;
                var outcome = Evaluate(def, center, a.HitHeight, a.HitRadius, a.Tracking, a.IsBreak, a.Intensity, isProjectile: false);
                if (outcome == HitOutcome.None) continue;
                if (outcome == HitOutcome.Dodged && att.DodgeEventSent) continue;
                _pending.Add(new PendingHit
                {
                    Attacker = att.Index, Action = a, Outcome = outcome, HitIndex = hitIndex,
                    Point = new Vec3(center.X, a.HitHeight, center.Z),
                });
            }

            foreach (var p in Projectiles)
            {
                if (p.Dead) continue;
                var def = Fighters[1 - p.Owner];
                var outcome = Evaluate(def, p.Position, p.Height, p.Radius, tracking: false, isBreak: false, p.Action.Intensity, isProjectile: true);
                if (outcome == HitOutcome.None) continue;
                if (outcome == HitOutcome.Dodged && p.DodgeEventSent) continue;
                _pending.Add(new PendingHit
                {
                    Attacker = p.Owner, Action = p.Action, Outcome = outcome, Projectile = p,
                    Point = Vec3.FromGround(p.Position, p.Height),
                });
            }

            // 2) Se aplican los resultados.
            foreach (var hit in _pending) Apply(hit);
            Projectiles.RemoveAll(p => p.Dead);
        }

        private HitOutcome Evaluate(Fighter def, Vec2 center, float height, float radius, bool tracking, bool isBreak, HitIntensity intensity, bool isProjectile)
        {
            if (def.State == FighterStateKind.KO || def.IsDown || def.InvulnTicks > 0) return HitOutcome.None;

            bool horizontal = Vec2.Distance(center, def.Position) <= radius + def.Def.BodyRadius;
            bool vertical = height + radius >= def.Height && height - radius <= def.Height + def.Def.BodyHeight;
            if (!horizontal || !vertical) return HitOutcome.None;

            if (def.State == FighterStateKind.Dodge && !tracking &&
                def.StateTick >= def.Def.DodgeInvulnStart && def.StateTick <= def.Def.DodgeInvulnEnd)
            {
                return HitOutcome.Dodged;
            }

            if (def.State == FighterStateKind.Guard || def.State == FighterStateKind.Blockstun)
            {
                if (isBreak) return HitOutcome.GuardBreak;
                if (def.State == FighterStateKind.Guard && def.ParryWindowLeft > 0 && !isProjectile) return HitOutcome.Parried;
                return HitOutcome.Blocked;
            }

            if (def.State == FighterStateKind.Action && def.ArmorLeft > 0 && def.Action != null &&
                def.ActionTick <= def.Action.LastActiveTick && !isBreak && intensity != HitIntensity.Definitiva)
            {
                return HitOutcome.Armored;
            }

            return HitOutcome.Hit;
        }

        private void Apply(PendingHit hit)
        {
            var att = Fighters[hit.Attacker];
            var def = Opponent(att);
            var a = hit.Action;
            bool fromProjectile = hit.Projectile != null;

            if (hit.Outcome == HitOutcome.Dodged)
            {
                if (fromProjectile) hit.Projectile.DodgeEventSent = true;
                else att.DodgeEventSent = true;
                EmitHit(att, def, a, hit, 0);
                return;
            }

            if (fromProjectile) hit.Projectile.Dead = true;
            else
            {
                att.HitMask |= 1 << hit.HitIndex;
                att.ActionConnected = true;
            }

            var push = fromProjectile ? hit.Projectile.Velocity.Normalized : att.Facing;
            int damage = 0;

            switch (hit.Outcome)
            {
                case HitOutcome.Hit:
                {
                    float scaling = def.ComboHits == 0
                        ? 1f
                        : Math.Max(Rules.MinComboScaling, 1f - Rules.ComboScalingStep * def.ComboHits);
                    damage = (int)Math.Round(a.Damage * scaling);
                    def.Grieta = 0; // la grieta se vuelve permanente al recibir un golpe
                    def.Health -= damage;
                    def.ComboHits++;
                    def.ComboDamage += damage;

                    bool wasAirborne = def.State == FighterStateKind.Airborne;
                    def.Action = null;

                    if (a.LaunchVelocity > 0f && def.ComboLaunches < Rules.MaxLaunchesPerCombo)
                    {
                        def.State = FighterStateKind.Airborne;
                        def.StateTick = 0;
                        def.VerticalVelocity = a.LaunchVelocity;
                        def.ComboLaunches++;
                    }
                    else if (wasAirborne)
                    {
                        if (a.CausesKnockdown) def.VerticalVelocity = Math.Min(def.VerticalVelocity, -3f);
                        else if (def.ComboHits <= Rules.MaxJuggleHits) def.VerticalVelocity = Math.Max(def.VerticalVelocity, Rules.JuggleBump);
                    }
                    else if (a.CausesKnockdown || a.Intensity == HitIntensity.Definitiva)
                    {
                        def.State = FighterStateKind.Airborne;
                        def.StateTick = 0;
                        def.VerticalVelocity = Rules.KnockdownPop;
                        def.ComboLaunches = Rules.MaxLaunchesPerCombo;
                    }
                    else
                    {
                        int hitstun = Math.Max(Rules.MinHitstun, a.Hitstun - Rules.HitstunDecayPerHit * (def.ComboHits - 1));
                        SetTimedState(def, FighterStateKind.Hitstun, hitstun);
                    }

                    ApplyPush(def, push, a.PushbackHit / def.Def.Weight);
                    GainEnergy(att, a.EnergyGainOnHit);
                    GainEnergy(def, damage / 5);
                    RecoverGrieta(att);

                    if (a.ActivatesResonanceOnHit && !att.ResonanceUsed && !att.ResonanceActive)
                    {
                        StartResonance(att, risky: true);
                    }
                    AddHitStop(a.HitStop);
                    break;
                }

                case HitOutcome.Blocked:
                {
                    SetTimedState(def, FighterStateKind.Blockstun, a.Blockstun);
                    def.GuardInteracted = true;
                    def.TicksSinceBlock = 0;
                    def.Firmeza -= a.GuardDamage;

                    float chipRatio = a.Intensity == HitIntensity.Definitiva ? Rules.DefinitivaChipRatio
                        : (att.ResonanceActive ? Rules.ResonanceChipRatio : 0f);
                    if (chipRatio > 0f)
                    {
                        int chip = Math.Min((int)Math.Round(a.Damage * chipRatio), Math.Max(0, def.Health - 1));
                        def.Health -= chip;
                        def.Grieta += chip;
                        damage = chip;
                    }

                    ApplyPush(def, push, a.PushbackBlock / def.Def.Weight);
                    GainEnergy(att, a.EnergyGainOnBlock);
                    GainEnergy(def, a.EnergyGainOnBlock / 2);
                    RecoverGrieta(att);

                    if (def.Firmeza <= 0f)
                    {
                        BreakGuard(def, att, a);
                    }
                    AddHitStop(Math.Max(2, a.HitStop - 2));
                    break;
                }

                case HitOutcome.Parried:
                {
                    SetTimedState(att, FighterStateKind.Stunned, def.Def.ParryStunOnAttacker);
                    def.ParryWindowLeft = 0;
                    def.GuardInteracted = true;
                    GainEnergy(def, Rules.EnergyOnParry);
                    if (def.ResonanceActive && def.Def.Trait == ResonanceTrait.ContrasAmplias) def.Firmeza = def.Def.MaxFirmeza;
                    AddHitStop(8);
                    break;
                }

                case HitOutcome.Armored:
                {
                    def.ArmorLeft--;
                    damage = (int)Math.Round(a.Damage * Rules.ArmorDamageRatio);
                    def.Health -= damage;
                    GainEnergy(att, a.EnergyGainOnBlock);
                    AddHitStop(5);
                    break;
                }

                case HitOutcome.GuardBreak:
                {
                    damage = a.Damage;
                    def.Health -= damage;
                    def.ComboHits++;
                    def.ComboDamage += damage;
                    GainEnergy(att, a.EnergyGainOnHit);
                    BreakGuard(def, att, a);
                    ApplyPush(def, push, a.PushbackHit * 0.5f / def.Def.Weight);
                    AddHitStop(a.HitStop);
                    break;
                }
            }

            EmitHit(att, def, a, hit, damage);

            if (hit.Outcome == HitOutcome.Hit || hit.Outcome == HitOutcome.Blocked ||
                hit.Outcome == HitOutcome.Parried || hit.Outcome == HitOutcome.GuardBreak)
            {
                StartAdvantageTracking(hit.Outcome == HitOutcome.Parried ? def.Index : att.Index, a.Id);
            }

            if (Config.TrainingMode && def.Health <= 0) def.Health = 1;
        }

        private void BreakGuard(Fighter def, Fighter att, ActionDefinition a)
        {
            SetTimedState(def, FighterStateKind.GuardBroken, Rules.GuardBrokenTicks);
            def.Firmeza = def.Def.MaxFirmeza * 0.5f;
            Emit(new CombatEvent
            {
                Type = CombatEventType.GuardBroken, Attacker = att.Index, Defender = def.Index, ActionId = a.Id,
                Point = Vec3.FromGround(def.Position, 1.2f),
            });
        }

        private void EmitHit(Fighter att, Fighter def, ActionDefinition a, PendingHit hit, int damage)
        {
            Emit(new CombatEvent
            {
                Type = CombatEventType.HitResolved,
                Attacker = att.Index,
                Defender = def.Index,
                ActionId = a.Id,
                Outcome = hit.Outcome,
                Intensity = a.Intensity,
                Damage = damage,
                ComboHits = def.ComboHits,
                FromProjectile = hit.Projectile != null,
                Point = hit.Point,
                Direction = hit.Projectile != null ? hit.Projectile.Velocity.Normalized : att.Facing,
            });
        }

        private void ApplyPush(Fighter f, Vec2 direction, float distance)
        {
            int ticks = Math.Max(1, Rules.PushbackTicks);
            f.PushTicks = ticks;
            f.PushVelocity = direction.Normalized * (distance / (ticks * Dt));
        }

        private void AddHitStop(int ticks)
        {
            if (!Config.HitStopEnabled) return;
            if (ticks > HitStop) HitStop = ticks;
        }

        private void GainEnergy(Fighter f, int amount)
        {
            f.Energy = SimMath.Clamp(f.Energy + amount, 0, Rules.MaxEnergy);
        }

        private static void RecoverGrieta(Fighter f)
        {
            if (f.Grieta <= 0) return;
            f.Health = Math.Min(f.Def.MaxHealth, f.Health + f.Grieta);
            f.Grieta = 0;
        }

        // ------------------------------------------------------------------ Resonancia, recursos y límites

        private void StartResonance(Fighter f, bool risky)
        {
            f.ResonanceActive = true;
            f.ResonanceUsed = true;
            f.ResonanceTicksLeft = risky ? f.Def.ResonanceRiskyTicks : f.Def.ResonanceSafeTicks;
            Emit(new CombatEvent
            {
                Type = CombatEventType.ResonanceStarted, Attacker = f.Index, Defender = 1 - f.Index,
                Point = Vec3.FromGround(f.Position, 1f), Damage = f.ResonanceTicksLeft,
            });
        }

        private void EndResonance(Fighter f)
        {
            if (!f.ResonanceActive) return;
            f.ResonanceActive = false;
            f.ResonanceTicksLeft = 0;
            Emit(new CombatEvent { Type = CombatEventType.ResonanceEnded, Attacker = f.Index, Defender = 1 - f.Index });
        }

        private void UpdateResources(Fighter f)
        {
            if (f.ResonanceActive && --f.ResonanceTicksLeft <= 0) EndResonance(f);

            f.TicksSinceBlock++;
            if (f.State != FighterStateKind.GuardBroken && f.TicksSinceBlock > Rules.FirmezaRegenDelay)
            {
                f.Firmeza = Math.Min(f.Def.MaxFirmeza, f.Firmeza + Rules.FirmezaRegenPerTick);
            }

            if (Config.TrainingInfiniteEnergy) f.Energy = Rules.MaxEnergy;
        }

        private void UpdateComboCap(Fighter f)
        {
            if (!f.IsInComboState || f.ComboHits == 0)
            {
                return;
            }
            f.ComboTicks++;
            if (f.ComboTicks <= Rules.MaxComboTicks || f.ComboCapped) return;

            // Tope de tiempo sin control: el defensor deja de ser golpeable y recupera el control al tocar suelo.
            f.ComboCapped = true;
            f.InvulnTicks = 999;
            if (f.State == FighterStateKind.Hitstun || f.State == FighterStateKind.GuardBroken) ToNeutral(f);
            Emit(new CombatEvent { Type = CombatEventType.ComboCapReached, Attacker = 1 - f.Index, Defender = f.Index, ComboHits = f.ComboHits });
        }

        private void UpdateTraining()
        {
            if (!Config.TrainingMode) return;
            foreach (var f in Fighters)
            {
                if (f.IsActionable) f.NeutralTicks++;
                else f.NeutralTicks = 0;
                if (f.NeutralTicks > 60 && Opponent(f).IsActionable)
                {
                    f.Health = f.Def.MaxHealth;
                    f.Grieta = 0;
                }
            }
        }

        private void SeparateBodies()
        {
            var a = Fighters[0];
            var b = Fighters[1];
            // En el aire alto se permite pasar por encima (evita bloqueos en lanzamientos).
            if (a.Height > 1.0f || b.Height > 1.0f) return;

            var delta = b.Position - a.Position;
            float dist = delta.Length;
            float min = a.Def.BodyRadius + b.Def.BodyRadius;
            if (dist >= min) return;

            var dir = dist > 1e-5f ? delta * (1f / dist) : a.Facing;
            float overlap = (min - dist) * 0.5f;
            a.Position -= dir * overlap;
            b.Position += dir * overlap;
        }

        private void ClampToArena(Fighter f)
        {
            float max = Rules.ArenaRadius - f.Def.BodyRadius;
            float len = f.Position.Length;
            if (len <= max) return;

            float overflow = len - max;
            f.Position = f.Position * (max / len);

            // Contra la pared, el empuje restante se transfiere al atacante (evita presión infinita en la esquina).
            if (f.PushTicks > 0)
            {
                var o = Opponent(f);
                var back = (o.Position - f.Position).Normalized;
                o.Position += back * overflow;
                float oMax = Rules.ArenaRadius - o.Def.BodyRadius;
                float oLen = o.Position.Length;
                if (oLen > oMax) o.Position = o.Position * (oMax / oLen);
            }
        }

        // ------------------------------------------------------------------ Ventaja de frames (entrenamiento)

        private void StartAdvantageTracking(int attacker, string actionId)
        {
            _advTracking = true;
            _advAttacker = attacker;
            _advAttackerFree = null;
            _advDefenderFree = null;
            _advAction = actionId;
        }

        private void UpdateAdvantage()
        {
            if (!_advTracking) return;
            var att = Fighters[_advAttacker];
            var def = Fighters[1 - _advAttacker];
            if (_advAttackerFree == null && att.IsActionable) _advAttackerFree = SimTick;
            if (_advDefenderFree == null && def.IsActionable) _advDefenderFree = SimTick;
            if (_advAttackerFree == null || _advDefenderFree == null) return;

            LastAdvantage = (int)(_advDefenderFree.Value - _advAttackerFree.Value);
            LastAdvantageAction = _advAction;
            LastAdvantageAttacker = _advAttacker;
            _advTracking = false;
        }

        // ------------------------------------------------------------------ Utilidades

        private void Emit(CombatEvent e)
        {
            e.Tick = SimTick;
            Events.Add(e);
            Telemetry.Record(e, this);
        }

        /// <summary>Huella del estado para pruebas de determinismo.</summary>
        public long StateHash()
        {
            unchecked
            {
                long h = 17;
                foreach (var f in Fighters)
                {
                    h = h * 31 + f.Health;
                    h = h * 31 + f.Energy;
                    h = h * 31 + (int)f.State;
                    h = h * 31 + f.StateTick;
                    h = h * 31 + (long)(f.Position.X * 1000);
                    h = h * 31 + (long)(f.Position.Z * 1000);
                    h = h * 31 + (long)(f.Height * 1000);
                }
                h = h * 31 + Projectiles.Count;
                h = h * 31 + SimTick;
                return h;
            }
        }
    }
}
