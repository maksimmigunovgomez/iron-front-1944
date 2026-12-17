import * as T from "three";

// Shared lattice. Index spacing grows with distance from the tank.
// Using identical breakpoints for a whole row/column avoids T-junctions.
export function terrainIndices(geometry, half) {
  const stride = half * 2 + 1;
  const attribute = new T.BufferAttribute(new Uint32Array(210000), 1).setUsage(
    T.DynamicDrawUsage,
  );
  geometry.setIndex(attribute);
  function axis(center, low) {
    const points = [];
    for (let i = 0; i < stride; i++) {
      const d = Math.abs(i - half - center);
      const spacing = d <= 16 ? 1 : d <= 36 ? 2 : d <= 80 ? 4 : low ? 12 : 8;
      if (i % spacing === 0) points.push(i);
    }
    return points;
  }
  return function update(x, z, low) {
    const cols = axis(x, low),
      rows = axis(z, low),
      indices = attribute.array;
    let k = 0;
    for (let j = 1; j < rows.length; j++)
      for (let i = 1; i < cols.length; i++) {
        const a = rows[j - 1] * stride,
          b = rows[j] * stride,
          c = cols[i - 1],
          d = cols[i];
        indices[k++] = a + c;
        indices[k++] = b + c;
        indices[k++] = a + d;
        indices[k++] = b + c;
        indices[k++] = b + d;
        indices[k++] = a + d;
      }
    geometry.setDrawRange(0, k);
    attribute.clearUpdateRanges();
    attribute.addUpdateRange(0, k);
    attribute.needsUpdate = true;
    // Interpolate on the same pair of triangles that is drawn, including coarse cells.
    function intervals(points) {
      const start = new Uint16Array(stride),
        end = new Uint16Array(stride);
      for (let i = 1; i < points.length; i++) {
        start.fill(points[i - 1], points[i - 1], points[i]);
        end.fill(points[i], points[i - 1], points[i]);
      }
      return { start, end };
    }
    const horizontal = intervals(cols),
      vertical = intervals(rows);
    const positions = geometry.attributes.position;
    return (x, z) => {
      const tx = Math.max(0, Math.min(2 * half - 0.00001, x + half)),
        tz = Math.max(0, Math.min(2 * half - 0.00001, z + half));
      const i = Math.floor(tx),
        j = Math.floor(tz);
      const a = horizontal.start[i],
        b = horizontal.end[i],
        c = vertical.start[j],
        d = vertical.end[j];
      const u = (tx - a) / (b - a),
        v = (tz - c) / (d - c);
      const top = positions.getY(c * stride + b),
        bottom = positions.getY(d * stride + a);
      return u + v <= 1
        ? top * u + bottom * v + positions.getY(c * stride + a) * (1 - u - v)
        : top * (1 - v) +
            bottom * (1 - u) +
            positions.getY(d * stride + b) * (u + v - 1);
    };
  };
}

// Keep matrices in one immutable source buffer and compact nearby instances.
export function nearby(mesh, base) {
  const matrices = mesh.instanceMatrix.array.slice(),
    colors = mesh.instanceColor.array.slice();
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  mesh.frustumCulled = false;
  return function select(x, z, radius, sample, min = 0) {
    let n = 0;
    for (let i = 0; i < matrices.length; i += 16) {
      const d2 = (matrices[i + 12] - x) ** 2 + (matrices[i + 14] - z) ** 2;
      if (d2 > radius ** 2 || d2 <= min ** 2) continue;
      mesh.instanceMatrix.array.set(matrices.subarray(i, i + 16), n * 16);
      mesh.instanceMatrix.array[n * 16 + 13] =
        sample(matrices[i + 12], matrices[i + 14]) +
        base(matrices[i + 5], i / 16);
      const j = (i / 16) * 3;
      mesh.instanceColor.array.set(colors.subarray(j, j + 3), n * 3);
      n++;
    }
    mesh.count = n;
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true;
  };
}
