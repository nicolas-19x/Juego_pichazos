using UnityEngine;

namespace Umbral.Graybox
{
    /// <summary>
    /// Creación de primitivas y materiales del graybox. Los materiales se clonan del material por defecto
    /// de la primitiva, así funcionan igual con URP o con el pipeline integrado (sin depender de nombres de shader).
    /// </summary>
    public static class GrayboxVisuals
    {
        private static Shader _transparentShader;
        private static bool _transparentSearched;

        public static GameObject Primitive(PrimitiveType type, string name, Transform parent, Color color)
        {
            var go = GameObject.CreatePrimitive(type);
            go.name = name;
            if (parent != null) go.transform.SetParent(parent, false);
            var col = go.GetComponent<Collider>();
            if (col != null) Object.Destroy(col); // la simulación no usa físicas para el combate
            var r = go.GetComponent<Renderer>();
            r.material = new Material(r.sharedMaterial) { color = color };
            return go;
        }

        /// <summary>Primitiva semitransparente (depuración y efectos). Si no hay shader transparente, queda opaca.</summary>
        public static GameObject TransparentPrimitive(PrimitiveType type, string name, Transform parent, Color color)
        {
            var go = Primitive(type, name, parent, color);
            var shader = TransparentShader();
            var r = go.GetComponent<Renderer>();
            if (shader != null)
            {
                r.material = new Material(shader) { color = color };
            }
            r.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            r.receiveShadows = false;
            return go;
        }

        private static Shader TransparentShader()
        {
            if (!_transparentSearched)
            {
                _transparentSearched = true;
                // "Sprites/Default" está siempre incluido y es transparente sin iluminación (URP y pipeline integrado).
                _transparentShader = Shader.Find("Sprites/Default");
            }
            return _transparentShader;
        }

        public static void SetColor(GameObject go, Color color)
        {
            var r = go.GetComponent<Renderer>();
            if (r != null) r.material.color = color;
        }
    }
}
