import http.server
import socketserver
import json
import os
import socket
import time
from urllib.parse import urlparse, parse_qs

PORT = 3000
DB_FILE = 'products.json'
PUBLIC_DIR = os.path.join(os.getcwd(), 'public')

ACTIVE_SESSIONS = {}

def clean_active_sessions():
    now = time.time()
    keys = list(ACTIVE_SESSIONS.keys())
    for sid in keys:
        if sid in ACTIVE_SESSIONS:
            if now - ACTIVE_SESSIONS[sid] > 8.0:
                try:
                    del ACTIVE_SESSIONS[sid]
                except KeyError:
                    pass

if not os.path.exists(PUBLIC_DIR):
    os.makedirs(PUBLIC_DIR)

if not os.path.exists(DB_FILE):
    with open(DB_FILE, 'w', encoding='utf-8') as f:
        json.dump([], f, ensure_ascii=False, indent=2)

def read_db():
    try:
        if os.path.exists(DB_FILE):
            with open(DB_FILE, 'r', encoding='utf-8') as f:
                return json.load(f)
    except Exception as e:
        print(f"Error reading database: {e}")
    return []

def write_db(data):
    try:
        with open(DB_FILE, 'w', encoding='utf-8') as f:
            json.dump(data, f, ensure_ascii=False, indent=2)
    except Exception as e:
        print(f"Error writing to database: {e}")

def get_local_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        # doesn't have to be reachable
        s.connect(('10.255.255.255', 1))
        IP = s.getsockname()[0]
    except Exception:
        IP = '127.0.0.1'
    finally:
        s.close()
    return IP

class MyHandler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        # Serve from public directory
        parsed = urlparse(path)
        clean_path = parsed.path
        if clean_path == '/':
            clean_path = '/index.html'
        
        # Get path relative to the public directory
        parts = clean_path.split('/')
        # Filter out empty parts and relative path hacks
        safe_parts = [p for p in parts if p and p != '..' and p != '.']
        
        target = os.path.join(PUBLIC_DIR, *safe_parts)
        return target

    def end_headers(self):
        # CORS
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        super().end_headers()

    def do_OPTIONS(self):
        self.send_response(200)
        self.end_headers()

    def do_GET(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if path == '/api/info':
            self.send_response(200)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.end_headers()
            info = {
                'ip': get_local_ip(),
                'port': PORT
            }
            self.wfile.write(json.dumps(info).encode('utf-8'))
            return

        elif path == '/api/active-users':
            self.send_response(200)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.end_headers()
            clean_active_sessions()
            res = {'count': len(ACTIVE_SESSIONS)}
            self.wfile.write(json.dumps(res).encode('utf-8'))
            return

        elif path == '/api/products':
            self.send_response(200)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.end_headers()
            products = read_db()
            self.wfile.write(json.dumps(products).encode('utf-8'))
            return

        elif path.startswith('/api/products/'):
            prod_id = path.split('/')[-1]
            products = read_db()
            product = next((p for p in products if str(p.get('id')) == prod_id), None)
            if product:
                self.send_response(200)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps(product).encode('utf-8'))
            else:
                self.send_response(404)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps({'error': 'Product not found'}).encode('utf-8'))
            return

        # Serve static file using parent class
        super().do_GET()

    def do_POST(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if path == '/api/products':
            content_length = int(self.headers.get('Content-Length', 0))
            post_data = self.rfile.read(content_length)
            try:
                new_product = json.loads(post_data.decode('utf-8'))
            except Exception:
                self.send_response(400)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps({'error': 'Invalid JSON'}).encode('utf-8'))
                return

            new_product['id'] = str(int(time.time() * 1000))
            products = read_db()
            products.append(new_product)
            write_db(products)

            self.send_response(201)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.end_headers()
            self.wfile.write(json.dumps(new_product).encode('utf-8'))
            return

        elif path == '/api/ping':
            content_length = int(self.headers.get('Content-Length', 0))
            post_data = self.rfile.read(content_length)
            try:
                data = json.loads(post_data.decode('utf-8'))
                session_id = data.get('sessionId')
                if session_id:
                    ACTIVE_SESSIONS[session_id] = time.time()
            except Exception:
                self.send_response(400)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps({'error': 'Invalid JSON'}).encode('utf-8'))
                return

            self.send_response(200)
            self.send_header('Content-Type', 'application/json; charset=utf-8')
            self.end_headers()
            self.wfile.write(json.dumps({'success': True}).encode('utf-8'))
            return

        self.send_response(404)
        self.end_headers()

    def do_PUT(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if path.startswith('/api/products/'):
            prod_id = path.split('/')[-1]
            content_length = int(self.headers.get('Content-Length', 0))
            put_data = self.rfile.read(content_length)
            try:
                updated_data = json.loads(put_data.decode('utf-8'))
            except Exception:
                self.send_response(400)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps({'error': 'Invalid JSON'}).encode('utf-8'))
                return

            products = read_db()
            found = False
            for i, p in enumerate(products):
                if str(p.get('id')) == prod_id:
                    updated_data['id'] = prod_id
                    products[i] = updated_data
                    found = True
                    break

            if found:
                write_db(products)
                self.send_response(200)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps(updated_data).encode('utf-8'))
            else:
                self.send_response(404)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps({'error': 'Product not found'}).encode('utf-8'))
            return

        self.send_response(404)
        self.end_headers()

    def do_DELETE(self):
        parsed = urlparse(self.path)
        path = parsed.path

        if path.startswith('/api/products/'):
            prod_id = path.split('/')[-1]
            products = read_db()
            new_products = [p for p in products if str(p.get('id')) != prod_id]

            if len(new_products) < len(products):
                write_db(new_products)
                self.send_response(200)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps({'success': True}).encode('utf-8'))
            else:
                self.send_response(404)
                self.send_header('Content-Type', 'application/json; charset=utf-8')
                self.end_headers()
                self.wfile.write(json.dumps({'error': 'Product not found'}).encode('utf-8'))
            return

        self.send_response(404)
        self.end_headers()

class ThreadingHTTPServer(socketserver.ThreadingMixIn, http.server.HTTPServer):
    daemon_threads = True

def run():
    server_address = ('0.0.0.0', PORT)
    httpd = ThreadingHTTPServer(server_address, MyHandler)
    local_ip = get_local_ip()
    print(f"==================================================")
    print(f"QR Code Product System running locally!")
    print(f"Admin Dashboard: http://localhost:{PORT}")
    print(f"Network Scan IP: http://{local_ip}:{PORT}")
    print(f"Ensure your phone is connected to the same Wi-Fi.")
    print(f"==================================================")
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\nShutting down server...")
        httpd.server_close()

if __name__ == '__main__':
    run()
