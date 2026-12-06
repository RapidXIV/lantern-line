# Option B "bright" palette: 48 colours, rethought ramps (not v1 + saturation).
# D76: per-type enemy hues are in palette_b_enemy_v2.py (+16, not listed here).
# check_palette uses PALETTE_CHECK (64). PALETTE_B itself stays 48.
# Keys are role names; v1 role equivalents noted where useful.
PALETTE_B = {
 # Charter kit (12): steel-blue armour with indigo shadows -> cool white rims; greener fatigues
 "#141A2E":"armor void / outline (indigo)", "#26345A":"armor shadow", "#3E5C8A":"steel",
 "#6688B8":"steel mid", "#9CC0E0":"steel light", "#C4D8EC":"metal rim",
 "#2E4A30":"fatigues dark", "#5E8A3C":"field green", "#A8743A":"webbing tan",
 "#D8A238":"brass", "#F0C870":"brass hi", "#D06A30":"copper (also Sinter ore streak)",
 # team colour, remappable (4): pushed cyan
 "#08506A":"tc-shadow", "#10A0B0":"tc-mid", "#40F0E0":"tc-light", "#D0FFF8":"tc-rim",
 # surveyor-beacon lamps (2): neutral white-hot core + lemon halo (flash is apricot, see FX)
 "#FFFFF4":"lamp-core (white-hot)", "#FFF08C":"lamp-halo (lemon)",
 # Cicatrix (10): saturated wine -> rose ramp, rust chitin, hot bile
 "#2A0C1A":"carapace void", "#6A1838":"wine shadow", "#B03A5C":"flesh", "#E0607A":"shell mid / NW rim",
 "#FFA0B0":"shell hi / scar trim", "#4A2A10":"chitin dark", "#8A5418":"chitin rust",
 "#D8D030":"bile", "#7A3A1A":"keratin", "#C88050":"keratin hi / blade",
 # terrain (10): bright khaki-sand basin, cool lavender-stone ridge, shared cool crack
 "#2E2A3A":"crack / deep shade (cool)", "#7A6440":"sand shadow", "#A08A5A":"sand mid",
 "#C8B07A":"sand light", "#88A43C":"scrub", "#4A4E6A":"ridge shadow (also Sinter body)",
 "#8A90B0":"ridge mid (also Sinter lit)", "#B4BAD4":"ridge light", "#E4E2F2":"ridge rim / lip (also Sinter rim)",
 "#6A2A48":"creep",
 # pearl (2)
 "#F4D8FF":"pearl facet", "#B89CFF":"mother-pearl",
 # UI / FX (8)
 "#0E1020":"ui-bg", "#E6DCC4":"ui-text", "#FFB020":"ui-amber (UI only)", "#40E070":"hp-green",
 "#FF3A3A":"hp-red", "#FFA850":"fx-flash (apricot, never white)", "#FF5A1E":"fx-fire", "#C8FF3A":"fx-acid",
}
assert len(PALETTE_B) == 48, len(PALETTE_B)
def rgb(h): return (int(h[1:3],16), int(h[3:5],16), int(h[5:7],16))

def _lab(h):
    r,g,b = [c/255 for c in rgb(h)]
    f = lambda c: ((c+0.055)/1.055)**2.4 if c > 0.04045 else c/12.92
    r,g,b = f(r),f(g),f(b)
    X=(0.4124*r+0.3576*g+0.1805*b)/0.95047; Y=0.2126*r+0.7152*g+0.0722*b; Z=(0.0193*r+0.1192*g+0.9505*b)/1.08883
    t = lambda v: v**(1/3) if v > 0.008856 else 7.787*v+16/116
    return 116*t(Y)-16, 500*(t(X)-t(Y)), 200*(t(Y)-t(Z))
def dE(a,b): return sum((x-y)**2 for x,y in zip(_lab(a),_lab(b)))**0.5

if __name__ == "__main__":
    ks = list(PALETTE_B)
    pairs = sorted((dE(a,b),a,b) for i,a in enumerate(ks) for b in ks[i+1:])
    for d,a,b in pairs[:12]: print(f"{d:5.1f} {a} {PALETTE_B[a]:28s} {b} {PALETTE_B[b]}")
    for a,b in [("#FFFFF4","#FFA850"),("#FFF08C","#FFA850"),("#FFFFF4","#EEE6FF"),("#FFF08C","#F0C870"),("#40F0E0","#E0607A")]:
        print("check", a, b, round(dE(a,b),1))
