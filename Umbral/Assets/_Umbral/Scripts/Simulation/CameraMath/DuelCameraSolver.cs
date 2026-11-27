using System;
using Umbral.Combat;

namespace Umbral.CameraMath
{
    /// <summary>Las tres opciones de cámara de la prueba A/B/C del graybox.</summary>
    public enum CameraMode
    {
        Lateral25D,
        DioramaEjeDuelo,
        ArenaLibre,
    }

    public struct CameraPose
    {
        public Vec3 Position;
        public Vec3 LookAt;
        public float FieldOfView;
    }

    [Serializable]
    public class CameraSettings
    {
        // 2.5D lateral
        public float LateralHeight = 1.5f;
        public float LateralLookHeight = 1.1f;
        public float LateralBaseDistance = 4.5f;
        public float LateralDistancePerMeter = 0.9f;
        public float LateralMinDistance = 6f;
        public float LateralFov = 40f;

        // Diorama con eje de duelo
        public float DioramaHeight = 3.4f;
        public float DioramaLookHeight = 0.9f;
        public float DioramaBaseDistance = 6.5f;
        public float DioramaDistancePerMeter = 0.65f;
        public float DioramaMinDistance = 7f;
        public float DioramaMaxDistance = 13f;
        public float DioramaYawOffset = 12f;   // grados de oblicuidad
        public float DioramaFov = 38f;

        // Arena libre (detrás del jugador 1)
        public float FreeBack = 4.5f;
        public float FreeSide = 1.2f;
        public float FreeHeight = 2.4f;
        public float FreeFov = 55f;
    }

    /// <summary>
    /// Calcula la pose de cámara a partir de las posiciones de los dos luchadores.
    /// Mantiene el lado de la cámara de forma continua: cuando los luchadores se cruzan,
    /// la cámara NO salta al otro lado (así no se pierde la orientación).
    /// La suavización temporal la aplica la vista.
    /// </summary>
    public sealed class DuelCameraSolver
    {
        public CameraSettings Settings = new CameraSettings();

        private Vec2 _lastLook = new Vec2(0f, 1f);
        private Vec2 _lastAxis = new Vec2(1f, 0f);

        public Vec2 LastLookDirection => _lastLook;

        public void Reset(Vec2 lookDirection)
        {
            _lastLook = lookDirection.Normalized;
            _lastAxis = new Vec2(_lastLook.Z, -_lastLook.X);
        }

        public CameraPose Solve(CameraMode mode, Vec2 p1, float h1, Vec2 p2, float h2)
        {
            var axis = p2 - p1;
            float separation = axis.Length;
            axis = separation > 1e-4f ? axis * (1f / separation) : _lastAxis;
            _lastAxis = axis;
            var center = (p1 + p2) * 0.5f;
            float airLift = Math.Max(h1, h2) * 0.35f;
            var s = Settings;

            switch (mode)
            {
                case CameraMode.Lateral25D:
                {
                    var look = ContinuousLook(axis.PerpLeft);
                    float dist = Math.Max(s.LateralMinDistance, s.LateralBaseDistance + separation * s.LateralDistancePerMeter);
                    var pos = center - look * dist;
                    return new CameraPose
                    {
                        Position = Vec3.FromGround(pos, s.LateralHeight + airLift),
                        LookAt = Vec3.FromGround(center, s.LateralLookHeight + airLift),
                        FieldOfView = s.LateralFov,
                    };
                }

                case CameraMode.DioramaEjeDuelo:
                {
                    var look = ContinuousLook(axis.PerpLeft);
                    var oblique = SimMath.RotateY(look, s.DioramaYawOffset);
                    float dist = SimMath.Clamp(s.DioramaBaseDistance + separation * s.DioramaDistancePerMeter, s.DioramaMinDistance, s.DioramaMaxDistance);
                    var pos = center - oblique * dist;
                    return new CameraPose
                    {
                        Position = Vec3.FromGround(pos, s.DioramaHeight + airLift),
                        LookAt = Vec3.FromGround(center, s.DioramaLookHeight + airLift),
                        FieldOfView = s.DioramaFov,
                    };
                }

                default:
                {
                    // Detrás del jugador 1 mirando al rival.
                    _lastLook = axis;
                    var pos = p1 - axis * s.FreeBack + axis.PerpLeft * -s.FreeSide;
                    var target = (p1 + axis * 2f + p2) * 0.5f;
                    return new CameraPose
                    {
                        Position = Vec3.FromGround(pos, s.FreeHeight + h1 * 0.5f),
                        LookAt = Vec3.FromGround(target, 1.0f + airLift),
                        FieldOfView = s.FreeFov,
                    };
                }
            }
        }

        /// <summary>Elige entre la perpendicular y su opuesta la más cercana a la dirección anterior.</summary>
        private Vec2 ContinuousLook(Vec2 perpendicular)
        {
            var look = Vec2.Dot(perpendicular, _lastLook) >= 0f ? perpendicular : -perpendicular;
            _lastLook = look;
            return look;
        }

        /// <summary>
        /// Convierte una entrada de pantalla (stick o teclas) en entrada relativa al rival.
        /// cameraRight/cameraForward son las direcciones horizontales de la cámara.
        /// </summary>
        public static void ScreenToDuel(float x, float y, Vec2 cameraRight, Vec2 cameraForward, Vec2 toOpponent,
            float deadZone, out sbyte forward, out sbyte lateral)
        {
            var world = cameraRight.Normalized * x + cameraForward.Normalized * y;
            var axis = toOpponent.Normalized;
            forward = SimMath.Quantize(Vec2.Dot(world, axis), deadZone);
            lateral = SimMath.Quantize(Vec2.Dot(world, axis.PerpLeft), deadZone);
        }
    }
}
