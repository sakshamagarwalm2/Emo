/**
 * AgentSocketServer manages local network socket lifecycle for the StandBy Dock.
 */
export class AgentSocketServer {
  private static instance: AgentSocketServer;
  private isListening = false;

  public static getInstance(): AgentSocketServer {
    if (!AgentSocketServer.instance) {
      AgentSocketServer.instance = new AgentSocketServer();
    }
    return AgentSocketServer.instance;
  }

  public startListener(port: number = 8080): void {
    if (this.isListening) return;
    this.isListening = true;
    console.log(`[EMO StandBy] Listener initialized on port ${port}`);
  }

  public stopListener(): void {
    this.isListening = false;
  }
}
