using System.Collections.Generic;

namespace Umbral.Combat
{
    /// <summary>Estados explícitos de la máquina de estados de combate.</summary>
    public enum FighterStateKind
    {
        Neutral,
        Guard,
        Action,
        Hitstun,
        Blockstun,
        ParryRecovery,   // contra fallida
        Stunned,         // contra recibida o repelido por una Liberación
        GuardBroken,
        Airborne,
        Knockdown,
        GetUp,
        Dodge,
        Backstep,
        KO,
    }

    /// <summary>Estado completo de un luchador dentro de la simulación.</summary>
    public sealed class Fighter
    {
        public readonly int Index;
        public CharacterDefinition Def;

        // Espacio
        public Vec2 Position;
        public float Height;
        public float VerticalVelocity;
        public Vec2 Facing = new Vec2(1f, 0f);

        // Recursos
        public int Health;
        public int Grieta;          // vida "agrietada": recuperable si golpeas, permanente si te golpean
        public float Firmeza;
        public int Energy;

        // Máquina de estados
        public FighterStateKind State;
        public int StateTick;
        public int StateDuration;

        // Acción en curso
        public ActionDefinition Action;
        public int ActionTick;
        public int ActionInstance;
        public bool ActionConnected;
        public int HitMask;
        public bool DodgeEventSent;
        public int ArmorLeft;
        public readonly List<string> ChainUsed = new List<string>();

        // Movimiento por estados
        public Vec2 PushVelocity;
        public int PushTicks;
        public sbyte DodgeDirection;

        // Resonancia y Liberación
        public bool ResonanceActive;
        public int ResonanceTicksLeft;
        public bool ResonanceUsed;
        public bool LiberationUsed;

        // Guardia
        public int ParryWindowLeft;
        public long GuardPressTick = long.MinValue / 4;
        public bool GuardInteracted;
        public int TicksSinceBlock = 1000;

        public int InvulnTicks;

        // Combo recibido (este luchador como defensor)
        public int ComboHits;
        public int ComboLaunches;
        public int ComboTicks;
        public int ComboDamage;
        public bool ComboCapped;

        // Entrada
        public readonly InputBuffer Buffer = new InputBuffer();
        public InputFrame LastInput;

        // Partida
        public int Wins;
        public int NeutralTicks;

        public Fighter(int index, CharacterDefinition def)
        {
            Index = index;
            Def = def;
        }

        public bool IsActionable => State == FighterStateKind.Neutral || State == FighterStateKind.Guard;
        public bool IsAirborne => State == FighterStateKind.Airborne;
        public bool IsDown => State == FighterStateKind.Knockdown || State == FighterStateKind.GetUp;

        /// <summary>Estados en los que el luchador está recibiendo presión o un combo (permiten Liberación).</summary>
        public bool IsUnderPressure =>
            State == FighterStateKind.Hitstun || State == FighterStateKind.Blockstun ||
            State == FighterStateKind.Airborne || State == FighterStateKind.GuardBroken;

        public bool IsInComboState =>
            State == FighterStateKind.Hitstun || State == FighterStateKind.Airborne || State == FighterStateKind.GuardBroken;

        public int EnergySegments(CombatRules rules) => Energy / rules.EnergySegment;

        public float HealthRatio => Def.MaxHealth > 0 ? (float)Health / Def.MaxHealth : 0f;

        public string StateLabel => State == FighterStateKind.Action && Action != null
            ? $"{Action.DisplayName} {ActionTick}/{Action.TotalTicks} ({Phase})"
            : State.ToString();

        /// <summary>Fase de la acción en curso: preparación, activa o recuperación.</summary>
        public string Phase
        {
            get
            {
                if (Action == null) return "-";
                if (ActionTick <= Action.Startup) return "preparación";
                if (ActionTick <= Action.LastActiveTick) return "activa";
                return "recuperación";
            }
        }
    }

    public sealed class Projectile
    {
        public int Id;
        public int Owner;
        public ActionDefinition Action;
        public Vec2 Position;
        public Vec2 Velocity;
        public float Height;
        public float Radius;
        public int TicksLeft;
        public bool DodgeEventSent;
        public bool Dead;
    }
}
