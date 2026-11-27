using Umbral.CameraMath;
using Umbral.Combat;
using UnityEngine;

namespace Umbral.Graybox
{
    /// <summary>
    /// Aplica la pose del DuelCameraSolver con suavizado acotado y sacudida opcional.
    /// En el graybox no usa Cinemachine para poder comparar los tres modos con la misma lógica;
    /// la integración con Cinemachine 3 está prevista para la Fase 2 (ver DECISIONS.md).
    /// </summary>
    public sealed class DuelCameraView
    {
        public readonly Camera Camera;
        public readonly DuelCameraSolver Solver = new DuelCameraSolver();
        public CameraMode Mode = CameraMode.DioramaEjeDuelo;
        public bool ShakeEnabled = true;

        private Vector3 _velocity;
        private Vector3 _basePosition;
        private Vector3 _lookAt;
        private bool _snap = true;
        private float _shake;
        private float _shakeAmplitude;

        public float PositionSmoothTime = 0.12f;
        public float LookSmoothing = 12f;

        public DuelCameraView(Camera camera)
        {
            Camera = camera;
        }

        public void SetMode(CameraMode mode)
        {
            Mode = mode;
            Solver.Reset(new Vec2(0f, 1f));
            _snap = true;
        }

        public void Snap() => _snap = true;

        public void AddShake(float amplitude, float seconds)
        {
            if (!ShakeEnabled) return;
            _shakeAmplitude = Mathf.Max(_shakeAmplitude, amplitude);
            _shake = Mathf.Max(_shake, seconds);
        }

        /// <summary>Dirección horizontal "derecha" de la cámara (para convertir la entrada de pantalla).</summary>
        public Vector3 FlatRight
        {
            get
            {
                var r = Camera.transform.right;
                r.y = 0f;
                return r.sqrMagnitude > 1e-4f ? r.normalized : Vector3.right;
            }
        }

        public Vector3 FlatForward
        {
            get
            {
                var f = Camera.transform.forward;
                f.y = 0f;
                return f.sqrMagnitude > 1e-4f ? f.normalized : Vector3.forward;
            }
        }

        public void UpdateCamera(Vector3 p1, Vector3 p2, float dt)
        {
            var pose = Solver.Solve(Mode, new Vec2(p1.x, p1.z), p1.y, new Vec2(p2.x, p2.z), p2.y);
            var targetPos = new Vector3(pose.Position.X, pose.Position.Y, pose.Position.Z);
            var targetLook = new Vector3(pose.LookAt.X, pose.LookAt.Y, pose.LookAt.Z);

            var t = Camera.transform;
            if (_snap)
            {
                _basePosition = targetPos;
                _lookAt = targetLook;
                _velocity = Vector3.zero;
                Camera.fieldOfView = pose.FieldOfView;
                _snap = false;
            }
            else
            {
                // Suavizado y aceleración limitados: evita mareo y cámara "flotante".
                _basePosition = Vector3.SmoothDamp(_basePosition, targetPos, ref _velocity, PositionSmoothTime, 40f, dt);
                _lookAt = Vector3.Lerp(_lookAt, targetLook, 1f - Mathf.Exp(-LookSmoothing * dt));
                Camera.fieldOfView = Mathf.Lerp(Camera.fieldOfView, pose.FieldOfView, 1f - Mathf.Exp(-6f * dt));
            }

            // La sacudida se suma sobre la posición base y no se acumula en el suavizado.
            var offset = Vector3.zero;
            if (_shake > 0f)
            {
                _shake -= dt;
                float k = Mathf.Clamp01(_shake * 8f);
                offset = Random.insideUnitSphere * _shakeAmplitude * k;
                if (_shake <= 0f) _shakeAmplitude = 0f;
            }
            t.position = _basePosition + offset;
            t.rotation = Quaternion.LookRotation(_lookAt - _basePosition, Vector3.up);
        }
    }
}
