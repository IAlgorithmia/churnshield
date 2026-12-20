import { createServer } from "node:http";
import { SMTPServer } from "smtp-server";

const messages = new Map();
const smtp = new SMTPServer({
  authOptional: true,
  disabledCommands: ["AUTH"],
  hideSTARTTLS: true,
  onData(stream, session, callback) {
    let message = "";
    stream.setEncoding("utf8");
    stream.on("data", (chunk) => {
      message += chunk;
    });
    stream.on("end", () => {
      const recipient = session.envelope.rcptTo[0]?.address.toLowerCase();
      if (!recipient) {
        callback(new Error("Email recipient is missing."));
        return;
      }
      messages.set(recipient, message);
      callback();
    });
  }
});

const http = createServer((request, response) => {
  const url = new URL(request.url ?? "/", "http://127.0.0.1");
  if (request.method === "GET" && url.pathname === "/healthz") {
    response.writeHead(200).end("ok");
    return;
  }

  if (request.method === "GET" && url.pathname === "/messages") {
    const recipient = url.searchParams.get("to")?.toLowerCase();
    const message = recipient ? messages.get(recipient) : undefined;
    if (!message) {
      response.writeHead(404, { "content-type": "application/json" });
      response.end(JSON.stringify({ error: "Email not found." }));
      return;
    }
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ message }));
    return;
  }

  response.writeHead(404).end();
});

smtp.listen(2525, "127.0.0.1");
http.listen(2526, "127.0.0.1");
