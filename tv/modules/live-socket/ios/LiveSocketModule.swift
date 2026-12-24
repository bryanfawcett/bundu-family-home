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
final class LiveSocket: SharedObject, URLSessionWebSocketDelegate {
  private let request: URLRequest
  private var session: URLSession?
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
    let session = URLSession(configuration: settings, delegate: self, delegateQueue: queue)
    let task = session.webSocketTask(with: request)
    self.session = session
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
    // The session keeps this object alive until then.
    session?.finishTasksAndInvalidate()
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

  func urlSession(
    _ session: URLSession, webSocketTask: URLSessionWebSocketTask,
    didOpenWithProtocol protocol: String?
  ) {
    emit(event: "open", arguments: [:] as [String: String])
  }

  /// Comes last however the connection ended, also when it never opened.
  func urlSession(_ session: URLSession, task: URLSessionTask, didCompleteWithError error: Error?) {
    let status = (task.response as? HTTPURLResponse)?.statusCode
    let code = (error as NSError?).map { "\($0.domain) \($0.code)" }
    emit(event: "close", arguments: ["reason": code ?? "", "status": status.map(String.init) ?? ""])
    session.finishTasksAndInvalidate()
  }
}
