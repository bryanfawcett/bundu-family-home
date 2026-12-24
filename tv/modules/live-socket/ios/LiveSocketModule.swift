import ExpoModulesCore

/// React Native's own WebSocket on Apple devices stops at TLS 1.2, and the
/// family home accepts nothing older than 1.3. Apple's newer one has it.
public final class LiveSocketModule: Module {
  public func definition() -> ModuleDefinition {
    Name("LiveSocket")

    Class(LiveSocket.self) {
      Constructor { (url: URL, origin: String) in
        LiveSocket(url: url, origin: origin)
      }
      Function("open") { (socket: LiveSocket) in socket.open() }
      Function("send") { (socket: LiveSocket, text: String) in socket.send(text) }
      Function("close") { (socket: LiveSocket) in socket.close() }
    }
  }
}

/// Says "open" once, "message" for each text, and "close" once at the end.
final class LiveSocket: SharedObject {
  private let request: URLRequest
  private var task: URLSessionWebSocketTask?

  init(url: URL, origin: String) {
    var request = URLRequest(url: url)
    request.setValue(origin, forHTTPHeaderField: "Origin")
    // The sign-in cookies belong to https, and this address says wss.
    var page = URLComponents(url: url, resolvingAgainstBaseURL: true)
    if page?.scheme == "wss" { page?.scheme = "https" }
    if let address = page?.url,
      let cookies = HTTPCookieStorage.shared.cookies(for: address) {
      for (name, value) in HTTPCookie.requestHeaderFields(with: cookies) {
        request.setValue(value, forHTTPHeaderField: name)
      }
    }
    self.request = request
    super.init()
  }

  func open() {
    let settings = URLSessionConfiguration.ephemeral
    settings.httpShouldSetCookies = false
    // One queue, one step at a time, so what arrives stays in order.
    let queue = OperationQueue()
    queue.maxConcurrentOperationCount = 1
    let events = LiveSocketEvents { [weak self] event, details in
      self?.emit(event: event, arguments: details)
    }
    let session = URLSession(configuration: settings, delegate: events, delegateQueue: queue)
    let task = session.webSocketTask(with: request)
    self.task = task
    task.resume()
    listen(to: task)
  }

  func send(_ text: String) {
    // A failure also ends the connection, which says "close".
    task?.send(.string(text)) { _ in }
  }

  func close() {
    task?.cancel(with: .normalClosure, reason: nil)
  }

  override func sharedObjectWillRelease() {
    close()
  }

  private func listen(to task: URLSessionWebSocketTask) {
    task.receive { [weak self] result in
      guard let self, case .success(let message) = result else { return }
      if case .string(let text) = message {
        self.emit(event: "message", arguments: ["data": text])
      }
      self.listen(to: task)
    }
  }
}

/// Hears from Apple's side, which a shared object can't do itself. The session
/// keeps it until the connection has ended.
private final class LiveSocketEvents: NSObject, URLSessionWebSocketDelegate {
  private let tell: (String, [String: String]) -> Void

  init(tell: @escaping (String, [String: String]) -> Void) {
    self.tell = tell
  }

  func urlSession(
    _ session: URLSession, webSocketTask: URLSessionWebSocketTask,
    didOpenWithProtocol protocol: String?
  ) {
    tell("open", [:])
  }

  /// Comes last however the connection ended, also when it never opened.
  func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
    let status = (task.response as? HTTPURLResponse).map { String($0.statusCode) }
    let reason = (error as NSError?).map { "\($0.domain) \($0.code)" }
    tell("close", ["reason": reason ?? "", "status": status ?? ""])
    session.finishTasksAndInvalidate()
  }
}
