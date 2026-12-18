# 🎡 Ruleta de sorteos

Ruleta web para rifas y sorteos: carga una lista de participantes y una lista de premios, gira y anuncia al ganador con una revelación animada y voz generada por IA.

Hecha con **HTML, CSS y JavaScript puro**, sin frameworks, sin dependencias y sin base de datos. Todo el código que se ejecuta está en este repositorio y se puede leer de principio a fin.

## ✨ Funciones

- **Carga de participantes** desde JSON, CSV o TXT (nombres, correos, unidad organizativa…), con detección automática de columnas.
- **Premios con cantidades**: nunca se entregan más unidades de las definidas. El premio de cada giro sale al azar entre los que quedan (o en el orden de la lista, si se prefiere).
- **No repetir ganadores**: quien gana sale de la ruleta.
- **Revelación del ganador** a pantalla completa: fuegos artificiales, confeti y el nombre letra por letra.
- **Anuncio por voz** con [Gemini TTS](https://ai.google.dev/) (opcional): *"¡Y el ganador de una licuadora es... María Pérez, de la Biblioteca Nacional!"*, sincronizado con la animación. La voz cambia al azar en cada anuncio. Sin clave, usa la voz del navegador.
- **Letrero** con el nombre que pasa bajo la flecha (útil con cientos de participantes).
- **Lista de ganadores** siempre visible y **exportación a Excel (.xlsx)**.
- **Panel de administración** en `/admin`; los cambios se reflejan al instante en la pantalla de la ruleta.

## 🎲 ¿Es realmente aleatoria?

Sí. Puedes comprobarlo en [`shared.js`](shared.js):

- El ganador se elige con `crypto.getRandomValues`, el generador criptográfico del navegador, **sin sesgo de módulo** (función `randomInt`). Todos los participantes tienen exactamente la misma probabilidad.
- El ganador se decide al **pulsar Girar**; la animación solo se encarga de llegar hasta él.
- El premio se elige como sacar un regalo de una bolsa: cada **unidad** restante tiene la misma probabilidad (función `drawPrize`).
- No existe ninguna forma de forzar o predeterminar un resultado.

## 🔒 Privacidad

- **Los datos nunca salen del navegador.** Participantes, premios, ganadores y la clave de Gemini se guardan en el `localStorage` del equipo donde se usa la ruleta. No hay servidor de datos ni base de datos.
- Lo único que sale del navegador es el texto del anuncio (nombre, unidad y premio) que se envía a Gemini para generar la voz, y solo si se activa esa opción.
- Este repositorio **no contiene** datos reales de personas, credenciales ni contraseñas (ver [`.gitignore`](.gitignore)). Los archivos de `datos-prueba/` son ficticios y generados con [`datos-prueba/generar.js`](datos-prueba/generar.js).

## 🚀 Uso local

Requiere [Node.js](https://nodejs.org/) (solo para el pequeño servidor local, sin dependencias):

```bash
node server.js
```

- Ruleta: <http://localhost:4747>
- Administración: <http://localhost:4747/admin>

En Windows también puedes hacer doble clic en `Abrir ruleta.bat`.

## 🐳 Despliegue con Docker

La imagen es un nginx que sirve los archivos estáticos y protege el sitio con usuario y contraseña.

```bash
# 1. Crea el usuario del login (ver docker/htpasswd.example)
printf 'usuario:%s\n' "$(openssl passwd -apr1 'tu-contraseña')" > docker/htpasswd

# 2. Construye y levanta el contenedor
docker compose up -d --build
```

El `docker-compose.yml` asume una red externa `nginx` con un proxy inverso delante; [`deploy/rifa-mc.conf`](deploy/rifa-mc.conf) es un ejemplo de vhost para ese proxy (HTTPS con Let's Encrypt).

## 📄 Formatos de archivo

**Participantes** (cualquiera de estos):

```json
["Ana Torres", "Luis Pérez"]
```

```json
[
  { "nombre": "Ana Torres", "unidad organizativa": "Biblioteca Nacional", "correo": "ana@ejemplo.com" }
]
```

**Premios**:

```json
[
  { "premio": "una canasta navideña", "cantidad": 60 },
  { "premio": "un Smart TV", "cantidad": 3 }
]
```

También acepta líneas de texto como `Canasta navideña x10`.

## 🗂️ Estructura

| Archivo | Qué contiene |
|---|---|
| `index.html` | Pantalla pública: ruleta, revelación del ganador y voz |
| `admin/index.html` | Panel de administración |
| `shared.js` | Lógica común: datos, azar, premios, lectura de archivos, voz de Gemini |
| `xlsx.js` | Generador de archivos Excel sin librerías externas |
| `server.js` | Servidor local mínimo (Node.js, sin dependencias) |
| `Dockerfile`, `docker/`, `docker-compose.yml` | Despliegue con Docker + nginx |
| `datos-prueba/` | Datos ficticios para probar (900 participantes, 140 premios) |

## 📜 Licencia

[MIT](LICENSE)
