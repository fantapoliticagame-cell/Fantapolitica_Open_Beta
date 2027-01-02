import { useQuery } from "@tanstack/react-query";

// File statici generati da motore/pubblica.py: stesse forme, da tenere allineate.
export interface Atto { titolo: string; url: string; nota?: string }
export interface RigaPunti { data: string; voce: string; punti: number; atti: Atto[]; presenti?: number; votazioni?: number }
interface Persona { id: string; nome: string; cognome: string; gruppo: string; regione: string | null; capogruppo: boolean; url: string }
export interface Senatore extends Persona {
  punti: number; posizione: number; presenza: number | null; settimane: number[]; ultimo: number; dal?: string;
}
export interface FuoriClassifica extends Persona { fuori: string }
export interface Evento { titolo: string; url: string; esito: string | null }
export interface Indice {
  dal: string; al: string; ultima_seduta: string | null; giornate: number; votazioni: number; settimane: string[]; categorie: Record<string, number[]>;
  senatori: Senatore[]; fuori: FuoriClassifica[];
  sedute: { data: string; votazioni: number; eventi: Evento[] }[];
}
export type Scheda = Persona & Partial<Senatore> & { fuori?: string; voci: Record<string, number>; categorie: Record<string, number[]>; dettaglio: RigaPunti[] };
export interface Deputato { id: string; nome: string; cognome: string; gruppo: string; url: string | null }

async function leggi<T>(file: string): Promise<T> {
  const r = await fetch(`/dati/${file}`);
  // Un file mancante sul sito statico può tornare come pagina HTML: non è un dato valido.
  if (!r.ok || !r.headers.get("content-type")?.includes("json")) throw new Error(`dati non disponibili: ${file}`);
  return r.json() as Promise<T>;
}

export const useIndice = () => useQuery({ queryKey: ["indice"], queryFn: () => leggi<Indice>("indice.json"), staleTime: 600_000 });
export const useScheda = (id: string) => useQuery({ queryKey: ["scheda", id], queryFn: () => leggi<Scheda>(`senatori/${id}.json`), retry: false });
export const useDeputati = () => useQuery({ queryKey: ["deputati"], queryFn: () => leggi<{ data: string; deputati: Deputato[] }>("deputati.json"), staleTime: Infinity });

const giorno = (iso: string, o: Intl.DateTimeFormatOptions) => new Date(`${iso}T12:00:00`).toLocaleDateString("it-IT", o);
export const dataLunga = (iso: string) => giorno(iso, { weekday: "long", day: "numeric", month: "long" });
export const dataBreve = (iso: string) => giorno(iso, { day: "numeric", month: "short" });
export const dataPiena = (iso: string) => giorno(iso, { day: "numeric", month: "long", year: "numeric" });
export const punti = (n: number) => (n > 0 ? `+${n}` : String(n).replace("-", "−"));
export const colorePunti = (n: number) => (n > 0 ? "text-emerald" : n < 0 ? "text-coral" : "text-muted-ink");
export const senzaAccenti = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const DUE = new Intl.NumberFormat("it-IT", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
/** Media settimanale: punti della settimana diviso 7, arrotondata solo qui. */
export const media = (puntiSettimana: number) => DUE.format(Math.round((puntiSettimana / 7) * 100) / 100 || 0).replace("-", "−");
export const spostaGiorni = (iso: string, n: number) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
