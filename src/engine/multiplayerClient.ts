import { OnlinePlayerInfo, PartyInfo, RaceLobbyInfo } from '../types/game';

export interface ChatMessage {
  id: string;
  sender: string;
  text: string;
  channel: string;
  ts: number;
}

export interface MultiplayerCallbacks {
  onInit?: (selfId: string, players: OnlinePlayerInfo[], parties: PartyInfo[], races: RaceLobbyInfo[], chat: ChatMessage[]) => void;
  onPlayersChange?: (players: OnlinePlayerInfo[]) => void;
  onPartiesChange?: (parties: PartyInfo[]) => void;
  onRacesChange?: (races: RaceLobbyInfo[]) => void;
  onChatMessage?: (msg: ChatMessage) => void;
  onMoneyReceived?: (from: string, amount: number) => void;
  onFriendEvent?: (msg: string) => void;
  onRaceGo?: (race: RaceLobbyInfo) => void;
  onRaceReward?: (amount: number, rank: number) => void;
  onPartyMission?: (missionId: string) => void;
  onStatusChange?: (connected: boolean) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private reconnectTimer: number | null = null;
  private players = new Map<string, OnlinePlayerInfo>();
  private selfId = '';
  private callbacks: MultiplayerCallbacks = {};
  private lastHello: { token?: string; username: string; outfitColor: string; skinColor: string; hairColor: string } | null = null;
  private closedManually = false;

  setCallbacks(cb: MultiplayerCallbacks) {
    this.callbacks = cb;
  }

  connect(hello: { token?: string; username: string; outfitColor: string; skinColor: string; hairColor: string }) {
    this.lastHello = hello;
    this.closedManually = false;
    this.openSocket();
  }

  private openSocket() {
    if (typeof window === 'undefined') return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws`;
    const sock = new WebSocket(url);
    this.ws = sock;

    sock.onopen = () => {
      this.callbacks.onStatusChange?.(true);
      if (this.lastHello) {
        this.send({ type: 'auth:hello', ...this.lastHello });
      }
    };

    sock.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'world:init') {
          this.selfId = msg.selfId;
          this.players.clear();
          (msg.players as OnlinePlayerInfo[]).forEach((p) => {
            if (p.id !== this.selfId) this.players.set(p.id, p);
          });
          this.callbacks.onInit?.(
            this.selfId,
            Array.from(this.players.values()),
            msg.parties || [],
            msg.races || [],
            msg.chat || [],
          );
        } else if (msg.type === 'player:joined') {
          if (msg.player && msg.player.id !== this.selfId) {
            this.players.set(msg.player.id, msg.player);
            this.callbacks.onPlayersChange?.(Array.from(this.players.values()));
          }
        } else if (msg.type === 'player:moved') {
          if (msg.player && msg.player.id !== this.selfId) {
            this.players.set(msg.player.id, msg.player);
          }
        } else if (msg.type === 'player:left') {
          this.players.delete(msg.id);
          this.callbacks.onPlayersChange?.(Array.from(this.players.values()));
        } else if (msg.type === 'parties:update') {
          this.callbacks.onPartiesChange?.(msg.parties || []);
        } else if (msg.type === 'races:update') {
          this.callbacks.onRacesChange?.(msg.races || []);
        } else if (msg.type === 'chat:message') {
          this.callbacks.onChatMessage?.(msg.message);
        } else if (msg.type === 'transfer:received') {
          this.callbacks.onMoneyReceived?.(msg.from, msg.amount);
        } else if (msg.type === 'social:friend_request') {
          this.callbacks.onFriendEvent?.(`${msg.from} size arkadaşlık isteği gönderdi.`);
        } else if (msg.type === 'social:friend_accepted') {
          this.callbacks.onFriendEvent?.(`${msg.username} arkadaşlık isteğinizi kabul etti.`);
        } else if (msg.type === 'race:go') {
          this.callbacks.onRaceGo?.(msg.race);
        } else if (msg.type === 'race:reward') {
          this.callbacks.onRaceReward?.(msg.amount, msg.rank);
        } else if (msg.type === 'party:mission_started') {
          this.callbacks.onPartyMission?.(msg.missionId);
        }
      } catch {
        // ignore parse errors
      }
    };

    sock.onclose = () => {
      this.callbacks.onStatusChange?.(false);
      if (!this.closedManually) {
        if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
        this.reconnectTimer = window.setTimeout(() => this.openSocket(), 2500);
      }
    };
  }

  getRemotePlayers(): OnlinePlayerInfo[] {
    return Array.from(this.players.values());
  }

  getSelfId(): string {
    return this.selfId;
  }

  send(payload: unknown) {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  disconnect() {
    this.closedManually = true;
    if (this.reconnectTimer) window.clearTimeout(this.reconnectTimer);
    this.ws?.close();
    this.ws = null;
  }
}

export const mpClient = new MultiplayerClient();
