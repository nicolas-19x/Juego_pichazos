using System;
using System.Collections.Generic;

namespace Umbral.Combat
{
    /// <summary>Familias de acción del documento de combate (categorías de videojuego).</summary>
    public enum ActionFamily
    {
        Rapida,
        Comprometida,
        Impacto,
        Energia,
        Movilidad,
        Area,
        Quiebre,
        Aerea,
        Sistema,
        Definitiva,
    }

    /// <summary>Intensidad ficticia del contacto: escala hit stop, reacción, cámara y sonido.</summary>
    public enum HitIntensity
    {
        Leve,
        Media,
        Fuerte,
        Definitiva,
    }

    public enum DirectionSlot
    {
        Neutral,
        Adelante,
        Atras,
    }

    /// <summary>Papel especial de una acción dentro de los sistemas de Resonancia.</summary>
    public enum SystemRole
    {
        Ninguno,
        ResonanciaSegura,
        Descarga,
        Definitiva,
        Impulso,
    }

    [Serializable]
    public class ProjectileSpec
    {
        public float Speed = 9f;          // m/s
        public int LifetimeTicks = 70;
        public float Radius = 0.35f;
        public float Height = 1.1f;
        public float SpawnForward = 0.6f; // distancia delante del luchador al aparecer
    }

    /// <summary>Ruta de cancelación: desde la acción actual, pulsar Button (con Direction) pasa a ActionId.</summary>
    [Serializable]
    public class CancelRoute
    {
        public CombatButton Button;
        public DirectionSlot Direction = DirectionSlot.Neutral;
        public bool AnyDirection = true;
        public string ActionId;

        public CancelRoute() { }

        public CancelRoute(CombatButton button, string actionId, DirectionSlot direction = DirectionSlot.Neutral, bool anyDirection = true)
        {
            Button = button;
            ActionId = actionId;
            Direction = direction;
            AnyDirection = anyDirection;
        }
    }

    /// <summary>
    /// Datos de una acción de combate. Todos los tiempos están en ticks de 1/60 s.
    /// Los valores del graybox son hipótesis que se ajustan con pruebas (brief §4.3).
    /// La simulación solo lee la parte de juego; los campos de presentación los lee la vista.
    /// </summary>
    [Serializable]
    public class ActionDefinition
    {
        public string Id;
        public string DisplayName;
        public ActionFamily Family;
        public HitIntensity Intensity = HitIntensity.Leve;
        public SystemRole Role = SystemRole.Ninguno;

        // --- Tiempo ---
        public int Startup = 6;
        public int Active = 3;
        public int Recovery = 10;

        // --- Volumen de impacto (en el espacio local del luchador) ---
        public float Reach = 1.0f;       // distancia hacia delante del centro del impacto
        public float HitHeight = 1.2f;   // altura del centro
        public float HitRadius = 0.4f;
        public int Hits = 1;             // número de impactos dentro de la ventana activa
        public int HitInterval = 0;      // ticks entre impactos si Hits > 1

        // --- Efecto ---
        public int Damage = 40;
        public int GuardDamage = 8;      // desgaste de Firmeza al ser bloqueada
        public int Hitstun = 16;
        public int Blockstun = 12;
        public float PushbackHit = 0.6f;   // metros
        public float PushbackBlock = 0.5f;
        public float LaunchVelocity = 0f;  // > 0 lanza al rival (m/s hacia arriba)
        public bool CausesKnockdown;       // derriba aunque no lance
        public int HitStop = 4;

        // --- Propiedades ---
        public bool Tracking;            // rastreo: alcanza a quien hace paso lateral
        public bool IsBreak;             // quiebre: vence a la guardia
        public int ArmorHits;            // impactos que absorbe durante preparación/activa
        public float LungeDistance;      // avance durante preparación + activa
        public float MoveDistance;       // desplazamiento puro (acciones de movilidad)
        public bool ActivatesResonanceOnHit; // entrada arriesgada a Resonancia

        // --- Recursos ---
        public int EnergyCost;
        public int EnergyGainOnHit = 20;
        public int EnergyGainOnBlock = 8;

        // --- Cancelaciones ---
        public int CancelGrace = 8;      // ticks tras la ventana activa en que aún se puede cancelar
        public List<CancelRoute> CancelInto = new List<CancelRoute>();

        // --- Proyectil (opcional) ---
        public ProjectileSpec Projectile;

        // --- Presentación (no la lee la simulación) ---
        public string AnimationKey;
        public string VfxKey;
        public string SfxKey;

        public int TotalTicks => Startup + Active + Recovery;
        public int FirstActiveTick => Startup + 1;
        public int LastActiveTick => Startup + Active;
        public bool IsProjectile => Projectile != null;
        public bool HasHitbox => !IsProjectile && Active > 0 && Damage > 0;

        public bool IsActiveAt(int actionTick) => actionTick >= FirstActiveTick && actionTick <= LastActiveTick;

        /// <summary>Índice de impacto (0..Hits-1) que corresponde a este tick, o -1 si no toca impacto.</summary>
        public int HitIndexAt(int actionTick)
        {
            if (!IsActiveAt(actionTick)) return -1;
            if (Hits <= 1) return 0;
            int local = actionTick - FirstActiveTick;
            int interval = HitInterval <= 0 ? 1 : HitInterval;
            int index = local / interval;
            return index < Hits ? index : Hits - 1;
        }
    }
}
