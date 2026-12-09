# Stein MCP Bridge — servidor local pro conector "Blender" do Claude.
# Escuta em 127.0.0.1:9876 e roda o Python que o Claude manda, no thread
# principal do Blender (via bpy.app.timers). Protocolo: JSON terminado em \0,
# {"type": "execute", "code": ..., "strict_json": ...} ->
# {"status": "ok", "result": ...} ou {"status": "error", "message": ...}.
# Uma conexão por pedido. Só aceita conexões da própria máquina.

bl_info = {
    "name": "Stein MCP Bridge",
    "author": "Stein in Capão",
    "version": (1, 0, 0),
    "blender": (4, 2, 0),
    "location": "Preferências > Add-ons > Stein MCP Bridge",
    "description": "Servidor local (porta 9876) para o conector Blender do Claude",
    "category": "System",
}

import bpy
import json
import queue
import socket
import threading
import traceback

HOST = "127.0.0.1"
PORT = 9876

_jobs = queue.Queue()
_server = {"sock": None, "thread": None, "running": False, "count": 0, "last": ""}


def _to_json(obj, strict):
    try:
        return json.dumps(obj)
    except (TypeError, ValueError):
        return json.dumps(obj, default=str)


def _run_job(req):
    kind = req.get("type")
    code = req.get("code")
    if kind not in (None, "execute") and code is None:
        return {"status": "error", "message": "tipo de pedido desconhecido: %r (chaves: %s)" % (kind, list(req.keys()))}
    if not isinstance(code, str):
        return {"status": "error", "message": "pedido sem 'code'"}
    ns = {"result": {}, "__name__": "__stein_mcp__"}
    try:
        exec(compile(code, "<claude>", "exec"), ns)
        return {"status": "ok", "result": ns.get("result")}
    except Exception:
        return {"status": "error", "message": traceback.format_exc()}


def _pump():
    # roda no thread principal do Blender
    try:
        while True:
            req, box, done = _jobs.get_nowait()
            box["resp"] = _run_job(req)
            _server["count"] += 1
            done.set()
    except queue.Empty:
        pass
    return 0.02 if _server["running"] else None


def _handle(conn):
    try:
        conn.settimeout(30)
        data = b""
        while not data.endswith(b"\0"):
            chunk = conn.recv(65536)
            if not chunk:
                break
            data += chunk
        raw = data.rstrip(b"\0")
        if not raw:
            return
        try:
            req = json.loads(raw.decode("utf-8"))
        except Exception as e:
            resp = {"status": "error", "message": "JSON inválido: %s" % e}
        else:
            box, done = {}, threading.Event()
            _jobs.put((req, box, done))
            if not done.wait(1800):
                resp = {"status": "error", "message": "tempo esgotado no Blender"}
            else:
                resp = box["resp"]
            _server["last"] = str(req.get("type"))
        out = _to_json(resp, True).encode("utf-8") + b"\0"
        conn.settimeout(None)
        conn.sendall(out)
    except Exception:
        traceback.print_exc()
    finally:
        try:
            conn.close()
        except Exception:
            pass


def _serve(sock):
    while _server["running"]:
        try:
            conn, addr = sock.accept()
        except OSError:
            break
        if addr[0] not in ("127.0.0.1", "::1"):
            conn.close()
            continue
        threading.Thread(target=_handle, args=(conn,), daemon=True).start()


def start_server():
    if _server["running"]:
        return True
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    try:
        sock.bind((HOST, PORT))
    except OSError as e:
        print("[Stein MCP] porta %d ocupada: %s" % (PORT, e))
        sock.close()
        return False
    sock.listen(8)
    _server.update(sock=sock, running=True)
    t = threading.Thread(target=_serve, args=(sock,), daemon=True)
    t.start()
    _server["thread"] = t
    if not bpy.app.timers.is_registered(_pump):
        bpy.app.timers.register(_pump, first_interval=0.1, persistent=True)
    print("[Stein MCP] servidor rodando em %s:%d" % (HOST, PORT))
    return True


def stop_server():
    _server["running"] = False
    s = _server.get("sock")
    if s:
        try:
            s.close()
        except Exception:
            pass
    _server["sock"] = None
    if bpy.app.timers.is_registered(_pump):
        bpy.app.timers.unregister(_pump)


class STEINMCP_OT_toggle(bpy.types.Operator):
    bl_idname = "steinmcp.toggle"
    bl_label = "Ligar/Desligar servidor MCP"

    def execute(self, context):
        if _server["running"]:
            stop_server()
        else:
            start_server()
        return {"FINISHED"}


class STEINMCP_PT_panel(bpy.types.Panel):
    bl_label = "Stein MCP"
    bl_space_type = "VIEW_3D"
    bl_region_type = "UI"
    bl_category = "Stein MCP"

    def draw(self, context):
        col = self.layout.column()
        if _server["running"]:
            col.label(text="Servidor rodando: %s:%d" % (HOST, PORT), icon="CHECKMARK")
            col.label(text="Pedidos: %d" % _server["count"])
            col.operator("steinmcp.toggle", text="Desligar", icon="PAUSE")
        else:
            col.label(text="Servidor desligado", icon="ERROR")
            col.operator("steinmcp.toggle", text="Ligar", icon="PLAY")


def _autostart():
    start_server()
    return None


def register():
    bpy.utils.register_class(STEINMCP_OT_toggle)
    bpy.utils.register_class(STEINMCP_PT_panel)
    bpy.app.timers.register(_autostart, first_interval=0.5)


def unregister():
    stop_server()
    bpy.utils.unregister_class(STEINMCP_PT_panel)
    bpy.utils.unregister_class(STEINMCP_OT_toggle)


if __name__ == "__main__":
    register()
