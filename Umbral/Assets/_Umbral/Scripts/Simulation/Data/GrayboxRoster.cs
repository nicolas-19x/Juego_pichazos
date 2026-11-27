using System.Collections.Generic;

namespace Umbral.Combat
{
    /// <summary>
    /// Definiciones de graybox de EJE (equilibrado) y BASTIÓN (pesado).
    /// Todos los números son HIPÓTESIS de prototipo: se miden y ajustan en el modo entrenamiento.
    /// Cuando el flujo de assets esté listo, estos datos se moverán a ScriptableObjects.
    /// </summary>
    public static class GrayboxRoster
    {
        public static CharacterDefinition CreateEje()
        {
            var c = new CharacterDefinition
            {
                Id = "eje",
                DisplayName = "EJE",
                MaxHealth = 1000,
                BodyRadius = 0.4f,
                BodyHeight = 1.8f,
                Weight = 1f,
                WalkForward = 2.6f,
                WalkBack = 2.0f,
                SideWalk = 1.6f,
                Trait = ResonanceTrait.ContrasAmplias,
                ResonanceActivationId = "eje_resonar",
                DescargaId = "eje_descarga",
                DefinitivaId = "eje_definitiva",
                ImpulsoId = "eje_impulso",
            };

            c.Actions.Add(new ActionDefinition
            {
                Id = "eje_rapida", DisplayName = "Golpe rápido", Family = ActionFamily.Rapida, Intensity = HitIntensity.Leve,
                Startup = 6, Active = 3, Recovery = 10, Reach = 1.05f, HitHeight = 1.3f, HitRadius = 0.4f,
                Damage = 40, GuardDamage = 8, Hitstun = 17, Blockstun = 12, PushbackHit = 0.4f, PushbackBlock = 0.5f, HitStop = 4,
                EnergyGainOnHit = 15, EnergyGainOnBlock = 6,
                CancelInto = new List<CancelRoute>
                {
                    new CancelRoute(CombatButton.Rapida, "eje_rapida2"),
                    new CancelRoute(CombatButton.Fuerte, "eje_fuerte"),
                    new CancelRoute(CombatButton.Poder, "eje_proyectil"),
                },
            });
            c.Actions.Add(new ActionDefinition
            {
                Id = "eje_rapida2", DisplayName = "Segundo golpe", Family = ActionFamily.Rapida, Intensity = HitIntensity.Leve,
                Startup = 7, Active = 3, Recovery = 14, Reach = 1.1f, HitHeight = 1.2f, HitRadius = 0.42f,
                Damage = 45, GuardDamage = 9, Hitstun = 18, Blockstun = 13, PushbackHit = 0.5f, PushbackBlock = 0.6f, HitStop = 5,
                EnergyGainOnHit = 15, EnergyGainOnBlock = 6,
                CancelInto = new List<CancelRoute>
                {
                    new CancelRoute(CombatButton.Fuerte, "eje_fuerte"),
                    new CancelRoute(CombatButton.Fuerte, "eje_lanzador", DirectionSlot.Atras, false),
                    new CancelRoute(CombatButton.Poder, "eje_proyectil"),
                },
            });
            c.Actions.Add(new ActionDefinition
            {
                Id = "eje_fuerte", DisplayName = "Golpe pesado", Family = ActionFamily.Impacto, Intensity = HitIntensity.Fuerte,
                Startup = 13, Active = 4, Recovery = 20, Reach = 1.3f, HitHeight = 1.2f, HitRadius = 0.5f, LungeDistance = 0.3f,
                Damage = 95, GuardDamage = 22, Hitstun = 24, Blockstun = 16, PushbackHit = 1.1f, PushbackBlock = 0.9f, HitStop = 7,
                EnergyGainOnHit = 30, EnergyGainOnBlock = 10,
                CancelInto = new List<CancelRoute> { new CancelRoute(CombatButton.Poder, "eje_proyectil") },
            });
            c.Actions.Add(new ActionDefinition
            {
                Id = "eje_quiebre", DisplayName = "Quiebre", Family = ActionFamily.Quiebre, Intensity = HitIntensity.Media,
                Startup = 18, Active = 3, Recovery = 26, Reach = 1.0f, HitHeight = 1.2f, HitRadius = 0.45f, LungeDistance = 0.4f,
                Damage = 70, GuardDamage = 0, Hitstun = 22, Blockstun = 0, PushbackHit = 0.6f, HitStop = 8, IsBreak = true,
                EnergyGainOnHit = 25,
            });
            c.Actions.Add(new ActionDefinition
            {
                Id = "eje_lanzador", DisplayName = "Lanzador", Family = ActionFamily.Aerea, Intensity = HitIntensity.Media,
                Startup = 11, Active = 3, Recovery = 24, Reach = 1.0f, HitHeight = 1.0f, HitRadius = 0.45f,
                Damage = 60, GuardDamage = 14, Hitstun = 20, Blockstun = 14, PushbackHit = 0.2f, PushbackBlock = 0.7f, HitStop = 6,
                LaunchVelocity = 6.5f, EnergyGainOnHit = 20, EnergyGainOnBlock = 8,
                CancelInto = new List<CancelRoute> { new CancelRoute(CombatButton.Rapida, "eje_remate") },
                CancelGrace = 14,
            });
            c.Actions.Add(new ActionDefinition
            {
                Id = "eje_remate", DisplayName = "Remate aéreo", Family = ActionFamily.Aerea, Intensity = HitIntensity.Fuerte,
                Startup = 8, Active = 5, Recovery = 16, Reach = 1.1f, HitHeight = 1.7f, HitRadius = 0.7f,
                Damage = 55, GuardDamage = 10, Hitstun = 20, Blockstun = 12, PushbackHit = 1.2f, PushbackBlock = 0.6f, HitStop = 7,
                CausesKnockdown = true, EnergyGainOnHit = 20,
            });
            c.Actions.Add(new ActionDefinition
            {
                Id = "eje_proyectil", DisplayName = "Esfera", Family = ActionFamily.Energia, Intensity = HitIntensity.Media,
                Startup = 14, Active = 1, Recovery = 22,
                Damage = 60, GuardDamage = 15, Hitstun = 20, Blockstun = 14, PushbackHit = 0.8f, PushbackBlock = 0.6f, HitStop = 5,
                EnergyGainOnHit = 15, EnergyGainOnBlock = 5,
                Projectile = new ProjectileSpec { Speed = 9f, LifetimeTicks = 70, Radius = 0.35f, Height = 1.2f },
            });
            c.Actions.Add(new ActionDefinition
            {
                Id = "eje_asalto", DisplayName = "Asalto resonante", Family = ActionFamily.Comprometida, Intensity = HitIntensity.Fuerte,
                Startup = 15, Active = 4, Recovery = 22, Reach = 1.2f, HitHeight = 1.2f, HitRadius = 0.5f, LungeDistance = 1.8f,
                Damage = 80, GuardDamage = 20, Hitstun = 24, Blockstun = 12, PushbackHit = 1.0f, PushbackBlock = 0.4f, HitStop = 7,
                Tracking = true, ActivatesResonanceOnHit = true, EnergyGainOnHit = 25,
            });
            c.Actions.Add(new ActionDefinition
            {
                Id = "eje_giro", DisplayName = "Giro de contención", Family = ActionFamily.Area, Intensity = HitIntensity.Media,
                Startup = 9, Active = 6, Recovery = 18, Reach = 0.3f, HitHeight = 1.0f, HitRadius = 1.25f,
                Damage = 50, GuardDamage = 12, Hitstun = 20, Blockstun = 12, PushbackHit = 1.0f, PushbackBlock = 0.8f, HitStop = 5,
                Tracking = true, EnergyGainOnHit = 15,
            });
            AddSystemActions(c, "eje", resonarDamage: 30, descargaDamage: 140, definitivaDamage: 300, impulsoDistance: 2.6f);

            c.Moves.Add(new MoveBinding(CombatButton.Rapida, DirectionSlot.Neutral, "eje_rapida"));
            c.Moves.Add(new MoveBinding(CombatButton.Fuerte, DirectionSlot.Neutral, "eje_fuerte"));
            c.Moves.Add(new MoveBinding(CombatButton.Fuerte, DirectionSlot.Adelante, "eje_quiebre"));
            c.Moves.Add(new MoveBinding(CombatButton.Fuerte, DirectionSlot.Atras, "eje_lanzador"));
            c.Moves.Add(new MoveBinding(CombatButton.Poder, DirectionSlot.Neutral, "eje_proyectil"));
            c.Moves.Add(new MoveBinding(CombatButton.Poder, DirectionSlot.Adelante, "eje_asalto"));
            c.Moves.Add(new MoveBinding(CombatButton.Poder, DirectionSlot.Atras, "eje_giro"));
            return c;
        }

        public static CharacterDefinition CreateBastion()
        {
            var c = new CharacterDefinition
            {
                Id = "bastion",
                DisplayName = "BASTIÓN",
                MaxHealth = 1150,
                BodyRadius = 0.5f,
                BodyHeight = 2.0f,
                Weight = 1.3f,
                WalkForward = 2.0f,
                WalkBack = 1.5f,
                SideWalk = 1.2f,
                DodgeTicks = 26,
                DodgeInvulnStart = 4,
                DodgeInvulnEnd = 14,
                DodgeDistance = 1.1f,
                BackstepTicks = 24,
                BackstepDistance = 1.3f,
                MaxFirmeza = 130,
                ParryWindow = 4,
                Trait = ResonanceTrait.ArmaduraPesada,
                ResonanceActivationId = "bastion_resonar",
                DescargaId = "bastion_descarga",
                DefinitivaId = "bastion_definitiva",
                ImpulsoId = "bastion_impulso",
            };

            c.Actions.Add(new ActionDefinition
            {
                Id = "bastion_rapida", DisplayName = "Golpe corto", Family = ActionFamily.Rapida, Intensity = HitIntensity.Leve,
                Startup = 8, Active = 3, Recovery = 13, Reach = 1.15f, HitHeight = 1.4f, HitRadius = 0.45f,
                Damage = 50, GuardDamage = 10, Hitstun = 18, Blockstun = 13, PushbackHit = 0.5f, PushbackBlock = 0.6f, HitStop = 5,
                EnergyGainOnHit = 15, EnergyGainOnBlock = 6,
                CancelInto = new List<CancelRoute>
                {
                    new CancelRoute(CombatButton.Fuerte, "bastion_fuerte"),
                    new CancelRoute(CombatButton.Fuerte, "bastion_lanzador", DirectionSlot.Atras, false),
                    new CancelRoute(CombatButton.Poder, "bastion_onda"),
                },
            });
            c.Actions.Add(new ActionDefinition
            {
                Id = "bastion_fuerte", DisplayName = "Mazazo", Family = ActionFamily.Impacto, Intensity = HitIntensity.Fuerte,
                Startup = 17, Active = 5, Recovery = 24, Reach = 1.5f, HitHeight = 1.3f, HitRadius = 0.6f, LungeDistance = 0.3f,
                Damage = 130, GuardDamage = 32, Hitstun = 26, Blockstun = 18, PushbackHit = 1.4f, PushbackBlock = 1.1f, HitStop = 9,
                ArmorHits = 1, EnergyGainOnHit = 35, EnergyGainOnBlock = 12,
            });
            c.Actions.Add(new ActionDefinition
            {
                Id = "bastion_quiebre", DisplayName = "Quiebre pesado", Family = ActionFamily.Quiebre, Intensity = HitIntensity.Fuerte,
                Startup = 20, Active = 4, Recovery = 28, Reach = 1.15f, HitHeight = 1.2f, HitRadius = 0.5f, LungeDistance = 0.5f,
                Damage = 90, GuardDamage = 0, Hitstun = 24, PushbackHit = 0.8f, HitStop = 10, IsBreak = true, CausesKnockdown = true,
                EnergyGainOnHit = 30,
            });
            c.Actions.Add(new ActionDefinition
            {
                Id = "bastion_lanzador", DisplayName = "Lanzador pesado", Family = ActionFamily.Aerea, Intensity = HitIntensity.Fuerte,
                Startup = 14, Active = 4, Recovery = 28, Reach = 1.1f, HitHeight = 1.1f, HitRadius = 0.5f,
                Damage = 75, GuardDamage = 18, Hitstun = 22, Blockstun = 16, PushbackHit = 0.2f, PushbackBlock = 0.9f, HitStop = 8,
                LaunchVelocity = 7f, EnergyGainOnHit = 25, EnergyGainOnBlock = 8,
                CancelInto = new List<CancelRoute> { new CancelRoute(CombatButton.Fuerte, "bastion_remate") },
                CancelGrace = 14,
            });
            c.Actions.Add(new ActionDefinition
            {
                Id = "bastion_remate", DisplayName = "Martillo aéreo", Family = ActionFamily.Aerea, Intensity = HitIntensity.Fuerte,
                Startup = 12, Active = 5, Recovery = 22, Reach = 1.2f, HitHeight = 1.9f, HitRadius = 0.75f,
                Damage = 75, GuardDamage = 14, Hitstun = 22, Blockstun = 14, PushbackHit = 1.4f, PushbackBlock = 0.7f, HitStop = 9,
                CausesKnockdown = true, EnergyGainOnHit = 25,
            });
            c.Actions.Add(new ActionDefinition
            {
                Id = "bastion_onda", DisplayName = "Onda sísmica", Family = ActionFamily.Area, Intensity = HitIntensity.Media,
                Startup = 16, Active = 5, Recovery = 26, Reach = 1.7f, HitHeight = 0.4f, HitRadius = 1.1f,
                Damage = 70, GuardDamage = 18, Hitstun = 22, Blockstun = 14, PushbackHit = 1.0f, PushbackBlock = 0.8f, HitStop = 6,
                Tracking = true, EnergyGainOnHit = 20, EnergyGainOnBlock = 8,
            });
            c.Actions.Add(new ActionDefinition
            {
                Id = "bastion_embestida", DisplayName = "Embestida resonante", Family = ActionFamily.Comprometida, Intensity = HitIntensity.Fuerte,
                Startup = 16, Active = 8, Recovery = 26, Reach = 1.0f, HitHeight = 1.2f, HitRadius = 0.6f, LungeDistance = 3.0f,
                Damage = 90, GuardDamage = 25, Hitstun = 26, Blockstun = 12, PushbackHit = 1.3f, PushbackBlock = 0.4f, HitStop = 8,
                ArmorHits = 1, ActivatesResonanceOnHit = true, EnergyGainOnHit = 30,
            });
            c.Actions.Add(new ActionDefinition
            {
                Id = "bastion_pisoton", DisplayName = "Pisotón", Family = ActionFamily.Area, Intensity = HitIntensity.Media,
                Startup = 10, Active = 3, Recovery = 20, Reach = 0.2f, HitHeight = 0.5f, HitRadius = 1.15f,
                Damage = 45, GuardDamage = 12, Hitstun = 18, Blockstun = 12, PushbackHit = 1.8f, PushbackBlock = 1.5f, HitStop = 6,
                Tracking = true, EnergyGainOnHit = 15,
            });
            AddSystemActions(c, "bastion", resonarDamage: 40, descargaDamage: 160, definitivaDamage: 320, impulsoDistance: 2.2f);

            c.Moves.Add(new MoveBinding(CombatButton.Rapida, DirectionSlot.Neutral, "bastion_rapida"));
            c.Moves.Add(new MoveBinding(CombatButton.Fuerte, DirectionSlot.Neutral, "bastion_fuerte"));
            c.Moves.Add(new MoveBinding(CombatButton.Fuerte, DirectionSlot.Adelante, "bastion_quiebre"));
            c.Moves.Add(new MoveBinding(CombatButton.Fuerte, DirectionSlot.Atras, "bastion_lanzador"));
            c.Moves.Add(new MoveBinding(CombatButton.Poder, DirectionSlot.Neutral, "bastion_onda"));
            c.Moves.Add(new MoveBinding(CombatButton.Poder, DirectionSlot.Adelante, "bastion_embestida"));
            c.Moves.Add(new MoveBinding(CombatButton.Poder, DirectionSlot.Atras, "bastion_pisoton"));
            return c;
        }

        private static void AddSystemActions(CharacterDefinition c, string prefix, int resonarDamage, int descargaDamage, int definitivaDamage, float impulsoDistance)
        {
            c.Actions.Add(new ActionDefinition
            {
                Id = prefix + "_resonar", DisplayName = "Resonar", Family = ActionFamily.Sistema, Intensity = HitIntensity.Media,
                Role = SystemRole.ResonanciaSegura,
                Startup = 10, Active = 3, Recovery = 14, Reach = 0.2f, HitHeight = 1.0f, HitRadius = 1.4f,
                Damage = resonarDamage, GuardDamage = 10, Hitstun = 18, Blockstun = 14, PushbackHit = 1.6f, PushbackBlock = 1.6f, HitStop = 6,
                ArmorHits = 99, Tracking = true, EnergyGainOnHit = 0, EnergyGainOnBlock = 0,
            });
            c.Actions.Add(new ActionDefinition
            {
                Id = prefix + "_descarga", DisplayName = "Descarga", Family = ActionFamily.Impacto, Intensity = HitIntensity.Fuerte,
                Role = SystemRole.Descarga,
                Startup = 12, Active = 4, Recovery = 26, Reach = 1.5f, HitHeight = 1.2f, HitRadius = 0.7f, LungeDistance = 0.6f,
                Damage = descargaDamage, GuardDamage = 50, Hitstun = 30, Blockstun = 18, PushbackHit = 2.0f, PushbackBlock = 1.2f, HitStop = 10,
                CausesKnockdown = true, Tracking = true, EnergyGainOnHit = 10,
            });
            c.Actions.Add(new ActionDefinition
            {
                Id = prefix + "_definitiva", DisplayName = "Definitiva", Family = ActionFamily.Definitiva, Intensity = HitIntensity.Definitiva,
                Role = SystemRole.Definitiva,
                Startup = 10, Active = 6, Recovery = 40, Reach = 1.8f, HitHeight = 1.2f, HitRadius = 0.9f, LungeDistance = 0.8f,
                Damage = definitivaDamage, GuardDamage = 60, Hitstun = 40, Blockstun = 20, PushbackHit = 2.5f, PushbackBlock = 1.5f, HitStop = 14,
                CausesKnockdown = true, Tracking = true, EnergyCost = 300, EnergyGainOnHit = 0, EnergyGainOnBlock = 0,
            });
            c.Actions.Add(new ActionDefinition
            {
                Id = prefix + "_impulso", DisplayName = "Impulso", Family = ActionFamily.Movilidad, Intensity = HitIntensity.Leve,
                Role = SystemRole.Impulso,
                Startup = 2, Active = 12, Recovery = 2, MoveDistance = impulsoDistance, Damage = 0, Tracking = true,
            });
        }
    }
}
