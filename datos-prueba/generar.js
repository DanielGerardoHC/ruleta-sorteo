// Genera datos de prueba: 900 participantes y 140 regalos.  Uso: node generar.js
const fs = require("fs");
const path = require("path");

let seed = 20261216;
const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rnd() * a.length)];

const NOMBRES = ["Ana", "Luis", "María", "Carlos", "Sofía", "Jorge", "Valentina", "Diego", "Camila", "Andrés", "Daniela", "José",
  "Fernanda", "Miguel", "Gabriela", "Juan", "Isabella", "Pedro", "Lucía", "Ricardo", "Paola", "Alejandro", "Mariana", "Fernando",
  "Natalia", "Roberto", "Andrea", "Eduardo", "Carolina", "Sebastián", "Laura", "Francisco", "Verónica", "Javier", "Claudia",
  "Manuel", "Patricia", "Raúl", "Adriana", "Héctor", "Mónica", "Óscar", "Elena", "Arturo", "Rosa", "Gerardo", "Silvia", "Rodrigo",
  "Beatriz", "Emilio", "Ximena", "Santiago", "Regina", "Mateo", "Renata", "Tomás", "Jimena", "Iván", "Diana", "Hugo"];
const APELLIDOS = ["García", "Hernández", "Martínez", "López", "González", "Pérez", "Rodríguez", "Sánchez", "Ramírez", "Cruz",
  "Flores", "Gómez", "Morales", "Vázquez", "Reyes", "Jiménez", "Torres", "Díaz", "Gutiérrez", "Ruiz", "Mendoza", "Aguilar",
  "Ortiz", "Castillo", "Moreno", "Romero", "Álvarez", "Chávez", "Rivera", "Juárez", "Ramos", "Domínguez", "Herrera", "Medina",
  "Castro", "Vargas", "Guzmán", "Velázquez", "Rojas", "Salazar", "Calderón", "Navarro", "Cortés", "Ríos", "Soto", "Delgado"];
const AREAS = ["Cultura", "Comunicaciones", "Administración", "Eventos", "Finanzas", "Recursos Humanos", "Informática",
  "Operaciones", "Logística", "Jurídico", "Ventas", "Atención al público"];

const plain = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

const usados = new Set(), correos = new Set(), participantes = [];
while (participantes.length < 900) {
  const n1 = pick(NOMBRES);
  const n2 = rnd() < 0.35 ? " " + pick(NOMBRES) : "";
  const a1 = pick(APELLIDOS), a2 = pick(APELLIDOS);
  const nombre = `${n1}${n2} ${a1} ${a2}`;
  if (usados.has(nombre) || n2.trim() === n1) continue;
  usados.add(nombre);
  let base = `${plain(n1)}.${plain(a1)}`, correo = `${base}@ejemplo.com`, i = 2;
  while (correos.has(correo)) correo = `${base}${i++}@ejemplo.com`;
  correos.add(correo);
  participantes.push({ nombre, "unidad organizativa": pick(AREAS), "correo electronico": correo });
}

// Del más pequeño al más grande: los premios grandes quedan para el final
const premios = [
  { premio: "Canasta navideña", cantidad: 60 },
  { premio: "Tarjeta de regalo $500", cantidad: 25 },
  { premio: "Termo personalizado", cantidad: 15 },
  { premio: "Audífonos inalámbricos", cantidad: 12 },
  { premio: "Bocina Bluetooth", cantidad: 10 },
  { premio: "Licuadora", cantidad: 6 },
  { premio: "Tablet", cantidad: 5 },
  { premio: "Bicicleta", cantidad: 3 },
  { premio: "Smart TV 50\"", cantidad: 3 },
  { premio: "Laptop", cantidad: 1 },
];

fs.writeFileSync(path.join(__dirname, "participantes-900.json"), JSON.stringify(participantes, null, 2));
fs.writeFileSync(path.join(__dirname, "premios-140.json"), JSON.stringify(premios, null, 2));
console.log(`participantes: ${participantes.length} (únicos: ${usados.size}) | regalos: ${premios.reduce((a, p) => a + p.cantidad, 0)}`);
