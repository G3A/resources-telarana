// Cómo se llama en pantalla cada tipo de recurso (G-21, D-09 en el ADR 0026). Los archivos guardan el tipo
// interno (`nota`, `texto`…) y no cambian; aquí solo se elige la palabra que ve el usuario. «Notas» queda
// para el cuerpo de cualquier recurso, así que ningún tipo puede llamarse «nota».
export const NOMBRE_TIPO = {
  tema: 'tema', link: 'link', nota: 'apunte', texto: 'mensaje', imagen: 'imagen', pdf: 'pdf',
  decision: 'decisión', opcion: 'opción', consecuencia: 'consecuencia',
};

export const nombreTipo = (t) => NOMBRE_TIPO[t] ?? t;
