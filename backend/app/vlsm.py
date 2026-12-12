"""Moteur VLSM IPv4, sans dépendance web."""
import ipaddress as ip
import math


class VLSMError(ValueError):
    pass


def parse_net(cidr: str) -> ip.IPv4Network:
    if "/" not in cidr:
        raise VLSMError(f"Préfixe manquant : {cidr} (ex. 192.168.10.0/24)")
    try:
        iface = ip.IPv4Interface(cidr.strip())
    except ValueError:
        raise VLSMError(f"CIDR IPv4 invalide : {cidr}")
    if iface.ip != iface.network.network_address:
        raise VLSMError(f"{cidr} n'est pas une adresse réseau ; vouliez-vous {iface.network} ?")
    return iface.network


def prefix_for(hosts: int, growth: float) -> tuple[int, int]:
    need = math.ceil(round(hosts * (100 + growth) / 100, 6))
    bits = (need + 1).bit_length()  # réseau + broadcast ; /30 au minimum
    if bits > 32:
        raise VLSMError(f"{need} hôtes dépasse la capacité IPv4")
    return 32 - bits, need


def free_after(base, reserved):
    """Retire les blocs réservés de la base ; refuse les chevauchements."""
    nets = [parse_net(c) for c in reserved]
    free = [base]
    for i, net in enumerate(nets):
        if not net.subnet_of(base):
            raise VLSMError(f"{net} est hors du bloc {base}")
        for other in nets[:i]:
            if net.overlaps(other):
                raise VLSMError(f"Chevauchement entre {other} et {net}")
        block = next(f for f in free if net.subnet_of(f))
        free.remove(block)
        free += list(block.address_exclude(net)) if block != net else []
    return free


def describe(net):
    return {"cidr": str(net), "network": str(net.network_address),
            "netmask": str(net.netmask), "prefix": net.prefixlen,
            "first_ip": str(net[1] if net.prefixlen < 31 else net[0]),
            "last_ip": str(net[-2] if net.prefixlen < 31 else net[-1]),
            "broadcast": str(net.broadcast_address), "capacity": net.num_addresses}


def plan(cidr: str, subnets: list[dict], reserved: list[str] = ()):
    base = parse_net(cidr)
    names = [s["name"].strip().lower() for s in subnets]
    if len(names) != len(set(names)):
        raise VLSMError("Chaque sous-réseau doit avoir un nom unique")
    free = free_after(base, reserved)
    reqs = [(s, *prefix_for(s["hosts"], s.get("growth", 0))) for s in subnets]
    result = []
    for s, prefix, need in sorted(reqs, key=lambda r: r[1]):  # plus grands d'abord
        fits = [f for f in free if f.prefixlen <= prefix]
        if not fits:
            left = sum(f.num_addresses for f in free)
            raise VLSMError(f"Bloc insuffisant : « {s['name']} » demande un /{prefix}, "
                            f"il reste {left} adresses dans {base}")
        block = min(fits, key=lambda f: (-f.prefixlen, f.network_address))
        net = ip.IPv4Network((block.network_address, prefix))
        free.remove(block)
        if block != net:
            free += block.address_exclude(net)
        usable = net.num_addresses - 2
        result.append({"name": s["name"].strip(), "requested": s["hosts"], "planned": need,
                       **describe(net), "usable": usable, "waste": usable - s["hosts"],
                       "utilization": round(100 * s["hosts"] / usable, 1)})
    free = sorted(ip.collapse_addresses(free))
    return {"base": describe(base),
            "subnets": sorted(result, key=lambda r: ip.IPv4Address(r["network"])),
            "free_blocks": [describe(f) for f in free],
            "free_addresses": sum(f.num_addresses for f in free)}


def lookup(address: str, cidr: str, allocations: list[dict]):
    try:
        addr = ip.IPv4Address(address.strip())
    except ValueError:
        raise VLSMError(f"Adresse IPv4 invalide : {address}")
    if addr not in parse_net(cidr):
        return {"status": "outside"}
    for a in allocations:
        net = parse_net(a["cidr"])
        if addr in net:
            role = ("réseau" if addr == net.network_address else
                    "broadcast" if addr == net.broadcast_address else "hôte")
            return {"status": "allocated", "name": a["name"], "cidr": str(net), "role": role}
    return {"status": "free"}
