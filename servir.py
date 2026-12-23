"""Servidor local de la demo (sin dependencias).
Uso:  python servir.py   ->  http://127.0.0.1:5173
Fuerza los tipos MIME correctos: en Windows, Python suele servir .js como text/plain
y el navegador bloquea los módulos ES.
"""
import http.server
import os

PORT = int(os.environ.get("PORT", "5173"))
os.chdir(os.path.dirname(os.path.abspath(__file__)))


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        ".js": "text/javascript",
        ".mjs": "text/javascript",
        ".css": "text/css",
        ".json": "application/json",
        ".svg": "image/svg+xml",
        ".html": "text/html",
        ".webp": "image/webp",
        ".glb": "model/gltf-binary",
    }

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128  # la vitrina 3D pide unos 35 archivos a la vez


with Server(("127.0.0.1", PORT), Handler) as httpd:
    print(f"Demo Pulsman en http://127.0.0.1:{PORT}")
    httpd.serve_forever()
