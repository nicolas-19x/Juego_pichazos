namespace Umbral.Combat
{
    public enum CombatEventType
    {
        ActionStarted,
        HitResolved,
        ProjectileSpawned,
        ProjectileClash,
        ResonanceStarted,
        ResonanceEnded,
        Liberation,
        GuardBroken,
        Knockdown,
        ComboCapReached,
        RoundStarted,
        FightStarted,
        RoundEnded,
        MatchEnded,
    }

    public enum HitOutcome
    {
        None,
        Hit,
        Blocked,
        Parried,
        Armored,
        Dodged,
        GuardBreak,
    }

    /// <summary>
    /// Evento común que la simulación emite y que consumen animación, VFX, sonido, cámara, HUD y telemetría.
    /// Así todos reaccionan al mismo resultado y no se acumulan efectos al azar.
    /// </summary>
    public struct CombatEvent
    {
        public CombatEventType Type;
        public long Tick;
        public int Attacker;   // índice del luchador que origina el evento (-1 si no aplica)
        public int Defender;
        public string ActionId;
        public HitOutcome Outcome;
        public HitIntensity Intensity;
        public int Damage;
        public int ComboHits;
        public bool FromProjectile;
        public Vec3 Point;
        public Vec2 Direction;
        public int Winner;     // RoundEnded / MatchEnded (-1 = empate)

        public override string ToString() =>
            $"[{Tick}] {Type} a={Attacker} d={Defender} {ActionId} {Outcome} dmg={Damage} combo={ComboHits}";
    }
}
