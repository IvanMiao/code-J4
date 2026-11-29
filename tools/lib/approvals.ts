import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { parse, stringify } from 'yaml';
import type { CastMember } from '../../src/engine/content.ts';
import { parseMap, type FieldMap } from '../../src/engine/map.ts';
import { BEATS, beatKey, beatShot } from './beats.ts';

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export interface Decision {
  status: ApprovalStatus;
  hash: string;
  note: string;
  at: string;
  legacy: boolean;
  history: Array<{ status: ApprovalStatus; hash: string; note: string; at: string }>;
}

export interface RequiredAsset {
  key: string;
  kind: 'bg' | 'layer' | 'sprite' | 'pose' | 'hand' | 'beat';
  hash: string;
  path: string;
  data: Record<string, unknown>;
}

export interface ReviewAsset extends RequiredAsset {
  decision?: Decision;
  stale: boolean;
}

export const APPROVALS_PATH = 'assets/approvals.yaml';
const LEGACY_NOTE = 'in main before the review flow';
const LEGACY_DATE = '2026-10-18';
const HANDS_PATH = 'public/fonts/hands';

const sha256 = (...parts: Uint8Array[]) => {
  const hash = createHash('sha256');
  for (const part of parts) hash.update(part);
  return hash.digest('hex').slice(0, 16);
};

function assetPath(root: string, file: string, art: string | null | undefined): string {
  return join(root, 'public', 'art', art ?? 'retro', `${file}.png`);
}

function placedIds(maps: Record<string, FieldMap>): string[] {
  return [...new Set(Object.values(maps).flatMap((map) => [map.player, ...map.actors.map((actor) => actor.id)]))].sort();
}

function mapSceneData(map: FieldMap) {
  return {
    walkable: map.walkable,
    blocked: map.blocked,
    triggers: map.triggers,
    foreground: map.foreground,
    anchors: map.anchors,
    actors: map.actors,
    exits: map.exits.map((exit) => ({ ...exit, face: exit.face ?? 'up' })),
    art: map.art,
    view: map.view,
    scaleFar: map.scaleFar,
    scaleNear: map.scaleNear,
    frameInset: map.frameInset,
    ...(map.layers.length ? { layers: map.layers } : {}),
    ...(map.paperGrain > 0 ? { paperGrain: map.paperGrain } : {}),
    ...(map.paintedTitle ? { paintedTitle: true } : {}),
    ...(map.peels.length ? { peels: map.peels } : {}),
    ...(map.props.length ? { props: map.props } : {}),
    script: map.script,
    player: map.player,
    dialogue: map.dialogue,
    intro: map.intro,
    ground: map.ground,
    width: map.width,
    height: map.height,
  };
}

export function loadApprovals(root = '.'): Record<string, Decision> {
  const path = join(root, APPROVALS_PATH);
  return existsSync(path) ? (parse(readFileSync(path, 'utf8')) as Record<string, Decision>) ?? {} : {};
}

export function requiredAssets(root = '.'): RequiredAsset[] {
  const mapDir = join(root, 'content/maps');
  const maps = Object.fromEntries(
    readDir(mapDir).filter((file) => file.endsWith('.tmj')).map((file) => [
      file.replace(/\.tmj$/, ''),
      parseMap(readFileSync(join(mapDir, file), 'utf8')),
    ]),
  ) as Record<string, FieldMap>;
  const cast = parse(readFileSync(join(root, 'content/cast/cast.yaml'), 'utf8')) as Record<string, CastMember>;
  const placed = placedIds(maps);
  const assets: RequiredAsset[] = [];

  for (const [id, map] of Object.entries(maps)) {
    const path = assetPath(root, map.background, map.art);
    const scenePath = id === 'ming_scriptorium' ? 'assets/scenes/ming_scriptorium' : null;
    const bundle = scenePath
      ? [
        readFileSync(join(root, `${scenePath}.yaml`)),
        readFileSync(join(root, `${scenePath}.art.json`)),
        ...[map.player, ...map.actors.map((actor) => actor.id)]
          .map((actorId) => readFileSync(assetPath(root, cast[actorId].sprite, cast[actorId].art))),
      ]
      : [];
    const hash = sha256(readFileSync(path), Buffer.from(JSON.stringify(mapSceneData(map))), ...bundle);
    assets.push({
      key: `bg:${id}`,
      kind: 'bg',
      hash,
      path: relative(root, path),
      data: { map, mapId: id, backgroundUrl: `/${relative(root, path).replaceAll('\\', '/')}` },
    });
    for (const layer of map.layers) {
      const layerPath = assetPath(root, layer.image, map.art);
      assets.push({
        key: `layer:${id}:${layer.id}`,
        kind: 'layer',
        hash: sha256(readFileSync(layerPath), Buffer.from(JSON.stringify(layer))),
        path: relative(root, layerPath),
        data: { mapId: id, layer },
      });
    }
  }

  const members = placed.filter((id) => cast[id]?.sheet !== 'pose');
  for (const id of members) {
    const member = cast[id];
    if (!member) continue;
    const path = assetPath(root, member.sprite, member.art);
    const signature = JSON.stringify({
      art: member.art ?? null,
      sheet: member.sheet ?? 'walk4',
      sprite: member.sprite,
      height: member.height ?? null,
    });
    assets.push({
      key: `sprite:${id}`,
      kind: 'sprite',
      hash: sha256(readFileSync(path), Buffer.from(signature)),
      path: relative(root, path),
      data: { castId: id, member, imageUrl: `/${relative(root, path).replaceAll('\\', '/')}` },
    });
  }

  for (const id of placed.filter((memberId) => cast[memberId]?.sheet === 'pose')) {
    const member = cast[id];
    if (!member) continue;
    const path = assetPath(root, member.sprite, member.art);
    const signature = JSON.stringify({ art: member.art ?? null, sheet: member.sheet, sprite: member.sprite, height: member.height ?? null });
    assets.push({
      key: `pose:${id}`,
      kind: 'pose',
      hash: sha256(readFileSync(path), Buffer.from(signature)),
      path: relative(root, path),
      data: { castId: id, member, imageUrl: `/${relative(root, path).replaceAll('\\', '/')}` },
    });
  }

  const bubbleMembers = new Set(
    Object.values(maps)
      .filter((map) => map.dialogue === 'bubble')
      .flatMap((map) => [map.player, ...map.actors.map((actor) => actor.id)]),
  );
  const handIds = new Set<string>();
  for (const id of bubbleMembers) handIds.add(cast[id]?.hand ?? 'kai');
  if (Object.values(maps).some((map) => map.dialogue === 'bubble' && map.art === 'ming')) handIds.add('song');
  for (const id of [...handIds].sort()) {
    const path = join(root, HANDS_PATH, `${id}.woff2`);
    assets.push({
      key: `hand:${id}`,
      kind: 'hand',
      hash: sha256(readFileSync(path)),
      path: relative(root, path),
      data: { handId: id, fontUrl: `/${relative(root, path).replaceAll('\\', '/')}` },
    });
  }
  const hashOf = new Map(assets.map((asset) => [asset.key, asset.hash]));
  for (const [route, beats] of Object.entries(BEATS)) {
    for (const beat of beats) {
      const map = maps[beat.map];
      if (!map) continue;
      const deps = [
        `bg:${beat.map}`,
        ...map.layers.map((layer) => `layer:${beat.map}:${layer.id}`),
        ...[...new Set([map.player, ...map.actors.map((actor) => actor.id)])].map((id) => `${cast[id]?.sheet === 'pose' ? 'pose' : 'sprite'}:${id}`),
        ...(map.dialogue === 'bubble' ? [...hashOf.keys()].filter((key) => key.startsWith('hand:')) : []),
      ].filter((key) => hashOf.has(key)).sort();
      const text = beat.knot ? knotSource(root, beat.knot) : '';
      assets.push({
        key: beatKey(route, beat.id),
        kind: 'beat',
        hash: sha256(Buffer.from(JSON.stringify({ deps: deps.map((key) => [key, hashOf.get(key)]), knot: beat.knot ?? null, text }))),
        path: beatShot(route, beat.id),
        data: { route, beat, deps },
      });
    }
  }
  return assets.sort((a, b) => a.key.localeCompare(b.key));
}

/** The ink source of a knot, from its header to the next knot. */
export function knotSource(root: string, knot: string): string {
  const dir = join(root, 'content/story');
  if (!existsSync(dir)) return '';
  for (const file of readDir(dir).filter((name) => name.endsWith('.ink')).sort()) {
    const lines = readFileSync(join(dir, file), 'utf8').split('\n');
    const start = lines.findIndex((line) => new RegExp(`^===\\s*${knot}\\s*(===)?\\s*$`).test(line));
    if (start < 0) continue;
    const end = lines.findIndex((line, i) => i > start && /^===/.test(line));
    return lines.slice(start, end < 0 ? undefined : end).join('\n').trim();
  }
  return '';
}

export function reviewAssets(root = '.'): ReviewAsset[] {
  const decisions = loadApprovals(root);
  return requiredAssets(root).map((asset) => {
    const decision = decisions[asset.key];
    return { ...asset, decision, stale: !!decision && decision.hash !== asset.hash };
  });
}

export function isLegacyAsset(root: string, path: string): boolean {
  const shown = spawnSync('git', ['show', `origin/main:${path.replaceAll('\\', '/')}`], {
    cwd: resolve(root),
    maxBuffer: 64 * 1024 * 1024,
  });
  if (shown.status !== 0 || !Buffer.isBuffer(shown.stdout)) return false;
  try {
    return shown.stdout.equals(readFileSync(join(root, path)));
  } catch {
    return false;
  }
}

export function seedApprovals(
  root = '.',
  existing = loadApprovals(root),
  isLegacy: (path: string) => boolean = (path) => isLegacyAsset(root, path),
): Record<string, Decision> {
  const decisions: Record<string, Decision> = { ...existing };
  for (const asset of requiredAssets(root)) {
    const previous = existing[asset.key];
    const legacy = isLegacy(asset.path);
    if (!legacy && previous && !previous.legacy) continue;
    decisions[asset.key] = {
      status: legacy ? 'approved' : 'pending',
      hash: asset.hash,
      note: legacy ? LEGACY_NOTE : '',
      at: LEGACY_DATE,
      legacy,
      history: previous?.history ?? [],
    };
  }
  return decisions;
}

function readDir(path: string): string[] {
  return readdirSync(path);
}

export function serializeApprovals(decisions: Record<string, Decision>): string {
  return stringify(decisions, { lineWidth: 0 });
}
