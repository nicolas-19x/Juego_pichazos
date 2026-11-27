using System;

namespace Umbral.Combat
{
    /// <summary>
    /// Reglas globales de combate. Todos los valores son HIPÓTESIS del graybox
    /// (ver docs/COMBAT_DESIGN.md) y se ajustan con telemetría y pruebas.
    /// </summary>
    [Serializable]
    public class CombatRules
    {
        // Energía (3 segmentos)
        public int MaxEnergy = 300;
        public int EnergySegment = 100;
        public int EnergyPerActionStart = 4;
        public int EnergyOnParry = 40;
        public int LiberationCost = 200;

        // Combos
        public float ComboScalingStep = 0.10f;
        public float MinComboScaling = 0.35f;
        public int MaxLaunchesPerCombo = 1;
        public int MaxJuggleHits = 6;
        public int HitstunDecayPerHit = 2;
        public int MinHitstun = 8;
        public int MaxComboTicks = 180;      // tope de tiempo sin control para el defensor (3 s)

        // Aire y suelo
        public float Gravity = 20f;
        public float GravityPerComboHit = 0.12f;
        public float JuggleBump = 2.5f;
        public float KnockdownPop = 3.5f;
        public int KnockdownTicks = 36;
        public int GetUpTicks = 18;

        // Defensa
        public int GuardBrokenTicks = 40;
        public int FirmezaRegenDelay = 60;
        public float FirmezaRegenPerTick = 0.5f;
        public int ParryTapThreshold = 15;   // soltar la guardia antes de esto sin interacción = contra fallida
        public float ArmorDamageRatio = 0.5f;

        // Resonancia
        public float ResonanceChipRatio = 0.25f;  // daño bloqueado que pasa a "grieta"
        public float DefinitivaChipRatio = 0.20f;
        public int ParryWindowResonanceBonus = 4;

        // Liberación
        public int LiberationInvuln = 20;
        public float LiberationPushDistance = 2.5f;
        public int LiberationStun = 16;

        // Empuje
        public int PushbackTicks = 6;

        // Entrada
        public int ChordLeniencyTicks = 2;

        // Ronda
        public int RoundTicks = 99 * 60;
        public int RoundsToWin = 2;
        public int MaxRounds = 5;
        public int RoundIntroTicks = 60;
        public int IntermissionTicks = 120;

        // Arena
        public float ArenaRadius = 8f;
        public float StartSeparation = 4f;
    }

    [Serializable]
    public class MatchConfig
    {
        public CombatRules Rules = new CombatRules();

        /// <summary>false = combate en línea (prueba 2.5D): sin movimiento ni esquiva lateral.</summary>
        public bool AllowLateral = true;

        public bool HitStopEnabled = true;

        /// <summary>Entrenamiento: sin fin de ronda, la vida se recupera al volver a neutral.</summary>
        public bool TrainingMode;

        public bool TrainingInfiniteEnergy;
    }
}
