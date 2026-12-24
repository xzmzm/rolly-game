import { MathUtils, Vector3 } from 'three';

const { clamp, smoothstep } = MathUtils;

// Radius of the pastry's centre line. The cross section is a little
// narrower along the axle than it is in the rolling direction.
export const DONUT_RING = .55, DONUT_WIDTH = .88;

// The simulation tracks an upright reference point so jump telemetry and
// switching rides are independent of lean. Resolve collisions at the actual
// axle. Rendering samples the same cross-section at the interpolated angle.
export class Tread {
  constructor() {
    this.center = new Vector3();
    this.offset = new Vector3();
    this.axle = new Vector3();
  }
  bank(ride, angle) {
    this.radius = ride.r;
    this.half = ride.half;
    this.round = ride.id === 'donut';
    this.sin = Math.sin(angle);
    this.cos = Math.cos(angle);
    this.flat = smoothstep(Math.abs(angle), .58, 1.55);
    this.x = ride.r * this.sin * (.36 + .48 * this.flat);
    this.height = this.extent(this.sin);
    return this;
  }
  align(p) {
    this.axle.crossVectors(p.f, p.u).normalize();
    this.offset.copy(this.axle).multiplyScalar(this.x).addScaledVector(p.u, this.height - this.radius);
    this.center.addVectors(p.p, this.offset);
    this.axle.multiplyScalar(this.cos).addScaledVector(p.u, -this.sin);
    return this;
  }
  // Distance from the hub to a supporting plane whose unit normal
  // projects onto the axle by the given amount.
  extent(axial) {
    const a = Math.min(1, Math.abs(axial));
    const radial = Math.sqrt(1 - a * a);
    if (this.round) return DONUT_RING * radial + (this.radius - DONUT_RING) * Math.hypot(radial, a * DONUT_WIDTH);
    return this.radius * radial + this.half * a;
  }
  // Horizontal position of the floor contact under a leaning tread.
  // Spread the shadow over the whole face when the wheel lies flat.
  get contactX() {
    let x;
    if (this.round) {
      const s = this.sin, c = this.cos;
      x = -DONUT_RING * s - (this.radius - DONUT_RING) * (1 - DONUT_WIDTH ** 2) *
        s * c / Math.hypot(c, s * DONUT_WIDTH);
    } else {
      x = this.half * this.cos * clamp(this.sin * 12, -1, 1) - this.radius * this.sin;
    }
    return this.x + x * (1 - this.flat);
  }
}
