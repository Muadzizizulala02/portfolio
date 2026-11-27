import { isIPv4, isIPv6 } from "node:net";

const UNKNOWN = "unknown";
const IPV6_GROUPS = 8;
const IPV4_MAPPED_PREFIX = [0, 0, 0, 0, 0, 0xffff];

export function clientIp(headers: Headers): string {
  const first = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return first || UNKNOWN;
}

function expandIpv6(address: string): number[] {
  const withoutZone = address.split("%")[0] ?? address;
  const tail = withoutZone.match(/(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  const text = tail
    ? withoutZone.replace(
        tail[0],
        `${((+tail[1]! << 8) | +tail[2]!).toString(16)}:${((+tail[3]! << 8) | +tail[4]!).toString(16)}`,
      )
    : withoutZone;
  const [head = "", rest] = text.split("::");
  const front = head ? head.split(":") : [];
  const back = rest === undefined ? [] : rest ? rest.split(":") : [];
  const fill =
    rest === undefined ? [] : Array<string>(IPV6_GROUPS - front.length - back.length).fill("0");
  return [...front, ...fill, ...back].map((group) => parseInt(group, 16));
}

// A single subscriber usually controls a whole /64, so keying on the full address would let one client rotate through addresses.
export function rateLimitSubject(ip: string): string {
  if (isIPv4(ip)) return ip;
  if (!isIPv6(ip.split("%")[0] ?? ip)) return UNKNOWN;
  const groups = expandIpv6(ip);
  if (IPV4_MAPPED_PREFIX.every((value, index) => groups[index] === value)) {
    const [high = 0, low = 0] = groups.slice(6);
    return `${high >> 8}.${high & 0xff}.${low >> 8}.${low & 0xff}`;
  }
  return `${groups
    .slice(0, 4)
    .map((group) => group.toString(16))
    .join(":")}::/64`;
}
