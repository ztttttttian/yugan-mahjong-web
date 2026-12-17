import { Plane, Raycaster, Vector2, Vector3 } from 'three';
import { screenPoint } from './layout.js';
import { tileSize } from './tiles.js';

export const fourBaoScale = 0.70;
export const fourBaoDrop = 0.28;
const spacing = 0.80;

function projectedBox(camera, size, min, max) {
  const rectangle = { left: Infinity, right: -Infinity, top: Infinity, bottom: -Infinity };
  for (const x of [min.x, max.x]) for (const y of [min.y, max.y]) for (const z of [min.z, max.z]) {
    const point = screenPoint(new Vector3(x, y, z), camera, size);
    rectangle.left = Math.min(rectangle.left, point.x);
    rectangle.right = Math.max(rectangle.right, point.x);
    rectangle.top = Math.min(rectangle.top, point.y);
    rectangle.bottom = Math.max(rectangle.bottom, point.y);
  }
  return rectangle;
}

export function fourBaoLayout(camera, size, obstacles, baoDock) {
  const { width, height } = size;
  const blocked = obstacles.concat(
    projectedBox(camera, size, new Vector3(-1.52, 0, -1.40), new Vector3(1.52, 0.28, 1.44)),
    projectedBox(camera, size, new Vector3(baoDock.x - 0.53, 0, -0.69), new Vector3(baoDock.x + 0.53, 0.10, 0.99)),
  );
  const cueFont = Math.min(44, Math.max(22, width * 0.033));
  const cueHalfWidth = cueFont + 15;
  const cueHeight = cueFont * 1.22 + 8;
  const ray = new Raycaster();
  const plane = new Plane(new Vector3(0, 1, 0));
  const halfWidth = 1.5 * spacing + tileSize.width * fourBaoScale / 2;
  const halfDepth = tileSize.height * fourBaoScale / 2;
  const portrait = width < height;
  const wide = width / height > 1.9;
  const minimumWidth = Math.min(portrait ? 100 : wide ? 96 : 110, width * 0.24);
  // Wide viewports have usable space alongside the table rails.
  const horizontalLimit = wide ? 13.5 : 10.1;
  const footprint = new Vector3(halfWidth, 0, halfDepth);
  const free = (rect, gap) => rect.left >= 8 && rect.right <= width - 8 &&
    rect.top >= 8 && rect.bottom <= height - 8 && blocked.every(other =>
      rect.right + gap <= other.left || other.right + gap <= rect.left ||
      rect.bottom + gap <= other.top || other.bottom + gap <= rect.top);

  const candidates = [];
  for (let row = 2; row < 39; row++) for (let col = 2; col < 19; col++) {
    const x = col / 20, y = row / 40;
    candidates.push({ x, y, distance: 2 * Math.abs(x - 0.5) + Math.abs(y - (portrait ? 0.39 : 0.5)) });
  }
  candidates.sort((a, b) => a.distance - b.distance);
  for (const { x, y } of candidates) {
    ray.setFromCamera(new Vector2(2 * x - 1, 1 - 2 * y), camera);
    for (const elevation of [1.85, 2.5, 3.2]) {
      plane.constant = -elevation;
      const center = ray.ray.intersectPlane(plane, new Vector3());
      if (!center || Math.abs(center.x) + halfWidth > horizontalLimit || center.z < -8.8 ||
          center.z > (portrait ? 22 : 8.8)) continue;
      const lower = center.clone().sub(footprint);
      const upper = center.clone().add(footprint);
      upper.y += tileSize.depth * fourBaoScale + fourBaoDrop;
      const row = projectedBox(camera, size, lower, upper);
      const top = row.top - 14;
      const left = (row.left + row.right) / 2;
      const caption = { left: left - cueHalfWidth, right: left + cueHalfWidth, top: top - cueHeight - 5, bottom: top + 6 };
      if (row.right - row.left < minimumWidth || !free(row, 6) || !free(caption, 4)) continue;
      return {
        points: Array.from({ length: 4 }, (_, index) => center.clone().add(new Vector3((index - 1.5) * spacing, 0, 0))),
        caption: { left, top },
      };
    }
  }
  return null;
}
