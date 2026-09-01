/**
 * 50 libros reales con ISBN-13 válido, elegidos como surtido plausible de una
 * librería independiente boliviana: narrativa latinoamericana, autores
 * bolivianos, clásicos, infantil y algo de ensayo.
 *
 * Los precios están en bolivianos y son órdenes de magnitud realistas para
 * Tarija (2026); el costo ronda el 50-55 % del precio, como suele ser.
 */
export type LibroSemilla = {
  isbn: string;
  titulo: string;
  autor: string;
  editorial: string;
  anio: number;
  categoria: string;
  costo: number;
  precio: number;
};

export const LIBROS: LibroSemilla[] = [
  { isbn: "9788437604947", titulo: "Cien años de soledad", autor: "Gabriel García Márquez", editorial: "Cátedra", anio: 1967, categoria: "Narrativa", costo: 62, precio: 120 },
  { isbn: "9788420471839", titulo: "Rayuela", autor: "Julio Cortázar", editorial: "Alianza", anio: 1963, categoria: "Narrativa", costo: 71, precio: 135 },
  { isbn: "9788437620589", titulo: "Pedro Páramo", autor: "Juan Rulfo", editorial: "Cátedra", anio: 1955, categoria: "Narrativa", costo: 42, precio: 85 },
  { isbn: "9788466345347", titulo: "La casa de los espíritus", autor: "Isabel Allende", editorial: "Debolsillo", anio: 1982, categoria: "Narrativa", costo: 66, precio: 125 },
  { isbn: "9788466338141", titulo: "La ciudad y los perros", autor: "Mario Vargas Llosa", editorial: "Debolsillo", anio: 1963, categoria: "Narrativa", costo: 58, precio: 110 },
  { isbn: "9788439732471", titulo: "El amor en los tiempos del cólera", autor: "Gabriel García Márquez", editorial: "Debolsillo", anio: 1985, categoria: "Narrativa", costo: 63, precio: 120 },
  { isbn: "9788433972446", titulo: "Los detectives salvajes", autor: "Roberto Bolaño", editorial: "Anagrama", anio: 1998, categoria: "Narrativa", costo: 88, precio: 165 },
  { isbn: "9788433920423", titulo: "El obsceno pájaro de la noche", autor: "José Donoso", editorial: "Alfaguara", anio: 1970, categoria: "Narrativa", costo: 74, precio: 140 },
  { isbn: "9789877385106", titulo: "Ficciones", autor: "Jorge Luis Borges", editorial: "Debolsillo", anio: 1944, categoria: "Narrativa", costo: 55, precio: 105 },
  { isbn: "9788420633114", titulo: "El Aleph", autor: "Jorge Luis Borges", editorial: "Alianza", anio: 1949, categoria: "Narrativa", costo: 53, precio: 100 },
  { isbn: "9788432243646", titulo: "La fiesta del chivo", autor: "Mario Vargas Llosa", editorial: "Alfaguara", anio: 2000, categoria: "Narrativa", costo: 76, precio: 145 },
  { isbn: "9788420674247", titulo: "Los ríos profundos", autor: "José María Arguedas", editorial: "Alianza", anio: 1958, categoria: "Narrativa", costo: 48, precio: 95 },
  { isbn: "9788437616001", titulo: "El llano en llamas", autor: "Juan Rulfo", editorial: "Cátedra", anio: 1953, categoria: "Narrativa", costo: 40, precio: 80 },
  { isbn: "9788478884452", titulo: "Mafalda 1", autor: "Quino", editorial: "Lumen", anio: 1964, categoria: "Historieta", costo: 31, precio: 65 },
  { isbn: "9788426445285", titulo: "Toda Mafalda", autor: "Quino", editorial: "Lumen", anio: 1993, categoria: "Historieta", costo: 130, precio: 240 },
  { isbn: "9788491052777", titulo: "El principito", autor: "Antoine de Saint-Exupéry", editorial: "Salamandra", anio: 1943, categoria: "Infantil", costo: 22, precio: 50 },
  { isbn: "9788478886203", titulo: "Alicia en el país de las maravillas", autor: "Lewis Carroll", editorial: "Alianza", anio: 1865, categoria: "Infantil", costo: 26, precio: 55 },
  { isbn: "9788498387087", titulo: "Cuentos de la selva", autor: "Horacio Quiroga", editorial: "Losada", anio: 1918, categoria: "Infantil", costo: 24, precio: 50 },
  { isbn: "9788478447770", titulo: "Momo", autor: "Michael Ende", editorial: "Alfaguara", anio: 1973, categoria: "Infantil", costo: 44, precio: 90 },
  { isbn: "9788420482880", titulo: "La historia interminable", autor: "Michael Ende", editorial: "Alfaguara", anio: 1979, categoria: "Infantil", costo: 62, precio: 120 },
  { isbn: "9788498382679", titulo: "Harry Potter y la piedra filosofal", autor: "J. K. Rowling", editorial: "Salamandra", anio: 1997, categoria: "Infantil", costo: 68, precio: 130 },
  { isbn: "9788445000724", titulo: "El hobbit", autor: "J. R. R. Tolkien", editorial: "Minotauro", anio: 1937, categoria: "Narrativa", costo: 58, precio: 115 },
  { isbn: "9788445071410", titulo: "El señor de los anillos", autor: "J. R. R. Tolkien", editorial: "Minotauro", anio: 1954, categoria: "Narrativa", costo: 175, precio: 320 },
  { isbn: "9788499890951", titulo: "1984", autor: "George Orwell", editorial: "Debolsillo", anio: 1949, categoria: "Narrativa", costo: 42, precio: 85 },
  { isbn: "9788499890944", titulo: "Rebelión en la granja", autor: "George Orwell", editorial: "Debolsillo", anio: 1945, categoria: "Narrativa", costo: 34, precio: 70 },
  { isbn: "9788497592208", titulo: "Un mundo feliz", autor: "Aldous Huxley", editorial: "Debolsillo", anio: 1932, categoria: "Narrativa", costo: 40, precio: 80 },
  { isbn: "9788435009645", titulo: "Crónica de una muerte anunciada", autor: "Gabriel García Márquez", editorial: "Debolsillo", anio: 1981, categoria: "Narrativa", costo: 36, precio: 75 },
  { isbn: "9788437603179", titulo: "Don Quijote de la Mancha", autor: "Miguel de Cervantes", editorial: "Cátedra", anio: 1605, categoria: "Clásicos", costo: 105, precio: 195 },
  { isbn: "9788437616124", titulo: "La Celestina", autor: "Fernando de Rojas", editorial: "Cátedra", anio: 1499, categoria: "Clásicos", costo: 48, precio: 95 },
  { isbn: "9788491050308", titulo: "Crimen y castigo", autor: "Fiódor Dostoyevski", editorial: "Alianza", anio: 1866, categoria: "Clásicos", costo: 78, precio: 150 },
  { isbn: "9788491043867", titulo: "Los hermanos Karamázov", autor: "Fiódor Dostoyevski", editorial: "Alianza", anio: 1880, categoria: "Clásicos", costo: 98, precio: 185 },
  { isbn: "9788420674902", titulo: "Ana Karénina", autor: "León Tolstói", editorial: "Alianza", anio: 1877, categoria: "Clásicos", costo: 92, precio: 175 },
  { isbn: "9788491047032", titulo: "Madame Bovary", autor: "Gustave Flaubert", editorial: "Alianza", anio: 1856, categoria: "Clásicos", costo: 56, precio: 110 },
  { isbn: "9788491050155", titulo: "Orgullo y prejuicio", autor: "Jane Austen", editorial: "Alianza", anio: 1813, categoria: "Clásicos", costo: 50, precio: 100 },
  { isbn: "9788420651361", titulo: "La metamorfosis", autor: "Franz Kafka", editorial: "Alianza", anio: 1915, categoria: "Clásicos", costo: 28, precio: 60 },
  { isbn: "9788420633664", titulo: "El proceso", autor: "Franz Kafka", editorial: "Alianza", anio: 1925, categoria: "Clásicos", costo: 46, precio: 90 },
  { isbn: "9788437634258", titulo: "La Regenta", autor: "Leopoldo Alas Clarín", editorial: "Cátedra", anio: 1885, categoria: "Clásicos", costo: 88, precio: 165 },
  { isbn: "9788420412146", titulo: "Veinte poemas de amor y una canción desesperada", autor: "Pablo Neruda", editorial: "Alianza", anio: 1924, categoria: "Poesía", costo: 30, precio: 65 },
  { isbn: "9788437610771", titulo: "Poeta en Nueva York", autor: "Federico García Lorca", editorial: "Cátedra", anio: 1940, categoria: "Poesía", costo: 44, precio: 90 },
  { isbn: "9788437617213", titulo: "Trilce", autor: "César Vallejo", editorial: "Cátedra", anio: 1922, categoria: "Poesía", costo: 46, precio: 95 },
  { isbn: "9789871136223", titulo: "Antología poética", autor: "Alejandra Pizarnik", editorial: "Corregidor", anio: 2000, categoria: "Poesía", costo: 52, precio: 105 },
  { isbn: "9788432232626", titulo: "Las venas abiertas de América Latina", autor: "Eduardo Galeano", editorial: "Siglo XXI", anio: 1971, categoria: "Ensayo", costo: 64, precio: 125 },
  { isbn: "9788432313486", titulo: "El libro de los abrazos", autor: "Eduardo Galeano", editorial: "Siglo XXI", anio: 1989, categoria: "Ensayo", costo: 48, precio: 95 },
  { isbn: "9788434482678", titulo: "Sapiens: de animales a dioses", autor: "Yuval Noah Harari", editorial: "Debate", anio: 2011, categoria: "Ensayo", costo: 96, precio: 180 },
  { isbn: "9788499926612", titulo: "Pedagogía del oprimido", autor: "Paulo Freire", editorial: "Siglo XXI", anio: 1968, categoria: "Ensayo", costo: 58, precio: 115 },
  { isbn: "9789871581658", titulo: "El derecho a la pereza", autor: "Paul Lafargue", editorial: "Longseller", anio: 1880, categoria: "Ensayo", costo: 26, precio: 55 },
  { isbn: "9789995421359", titulo: "Raza de bronce", autor: "Alcides Arguedas", editorial: "Plural", anio: 1919, categoria: "Boliviana", costo: 45, precio: 90 },
  { isbn: "9789995410407", titulo: "Juan de la Rosa", autor: "Nataniel Aguirre", editorial: "Plural", anio: 1885, categoria: "Boliviana", costo: 42, precio: 85 },
  { isbn: "9789995411251", titulo: "Felipe Delgado", autor: "Jaime Saenz", editorial: "Plural", anio: 1979, categoria: "Boliviana", costo: 68, precio: 130 },
  { isbn: "9789995412197", titulo: "La virgen de las siete calles", autor: "Alfredo Flores", editorial: "Plural", anio: 1941, categoria: "Boliviana", costo: 38, precio: 78 },
];

export type ArticuloSemilla = {
  sku: string;
  titulo: string;
  categoria: string;
  costo: number;
  precio: number;
};

export const ARTICULOS: ArticuloSemilla[] = [
  { sku: "ART-00001", titulo: "Cuaderno cosido A5 tapa dura", categoria: "Papelería", costo: 18, precio: 42 },
  { sku: "ART-00002", titulo: "Marcapáginas de cuero repujado", categoria: "Regalo", costo: 12, precio: 30 },
  { sku: "ART-00003", titulo: "Taza «Leer es resistir»", categoria: "Regalo", costo: 25, precio: 60 },
  { sku: "ART-00004", titulo: "Separador metálico grabado", categoria: "Regalo", costo: 9, precio: 22 },
  { sku: "ART-00005", titulo: "Bolígrafo de madera de cedro", categoria: "Papelería", costo: 14, precio: 35 },
];
