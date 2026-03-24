var API = "https://crm.skch.cz/ajax0/procedure.php";
var API2 = "http://lmpss3.dev.spsejecna.net/procedure.php";
 
var uzivatele = [];
var napoje = [];
var aktualniUzivatel = null;
var pocty = {};
var mesic = new Date().getMonth() + 1;
var rok = new Date().getFullYear();
 
async function api(cmd, metoda, data) {
    var adresy = [API, API2];
    for (var i = 0; i < adresy.length; i++) {
        try {
            var odpoved = await fetch(adresy[i] + "?cmd=" + cmd, {
                method: metoda || "GET",
                headers: { "Content-Type": "application/json" },
                body: data ? JSON.stringify(data) : undefined
            });
            return await odpoved.json();
        } catch (e) {
            if (i === adresy.length - 1) throw e;
        }
    }
}
 
function ulozUzivatele(u) {
    localStorage.setItem("uzivatel", JSON.stringify(u));
    var exp = new Date();
    exp.setDate(exp.getDate() + 30);
    document.cookie = "uzivatel=" + encodeURIComponent(JSON.stringify(u)) + "; expires=" + exp.toUTCString() + "; path=/";
}
 
function nactiUzivatele() {
    var ls = localStorage.getItem("uzivatel");
    if (ls) return JSON.parse(ls);
    var cookies = document.cookie.split("; ");
    for (var i = 0; i < cookies.length; i++) {
        if (cookies[i].startsWith("uzivatel=")) {
            return JSON.parse(decodeURIComponent(cookies[i].split("=")[1]));
        }
    }
    return null;
}
 
function ulozRozdelany() {
    sessionStorage.setItem("rozdelany", JSON.stringify({ id: aktualniUzivatel.id, pocty: pocty }));
}
 
function nactiRozdelany(id) {
    var data = sessionStorage.getItem("rozdelany");
    if (!data) return null;
    var obj = JSON.parse(data);
    if (String(obj.id) === String(id)) return obj.pocty;
    return null;
}
 
var toastTimer;
function toast(text, barva) {
    var el = document.getElementById("toast");
    el.textContent = text;
    el.style.background = barva || "#333";
    el.style.display = "block";
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function() { el.style.display = "none"; }, 3000);
}
 
function getFrontu() {
    var data = localStorage.getItem("offline_fronta");
    if (!data) return [];
    return JSON.parse(data);
}
 
function addDoFronty(data) {
    var fronta = getFrontu();
    fronta.push(data);
    localStorage.setItem("offline_fronta", JSON.stringify(fronta));
    document.getElementById("offline-info").style.display = "block";
    document.getElementById("offline-info").textContent = "Čeká na odeslání: " + fronta.length + "x";
}
 
async function odesliCoJeVeFronte() {
    var fronta = getFrontu();
    if (fronta.length == 0) return;
    var novaFronta = [];
    for (var i = 0; i < fronta.length; i++) {
        try {
            await api("saveDrinks", "POST", fronta[i]);
        } catch(e) {
            novaFronta.push(fronta[i]);
        }
    }
    localStorage.setItem("offline_fronta", JSON.stringify(novaFronta));
    if (novaFronta.length == 0) {
        document.getElementById("offline-info").style.display = "none";
        toast("Offline záznamy odeslány!", "#2d7a3a");
    }
}
 
window.addEventListener("online", function() {
    odesliCoJeVeFronte();
});
 
window.onload = async function() {
    try {
        var vysledky = await Promise.all([api("getPeopleList"), api("getTypesList")]);
        var rawUzivatele = vysledky[0];
        var rawNapoje = vysledky[1];
 
        if (!Array.isArray(rawUzivatele)) rawUzivatele = Object.values(rawUzivatele);
        if (!Array.isArray(rawNapoje)) rawNapoje = Object.values(rawNapoje);
 
        for (var i = 0; i < rawUzivatele.length; i++) {
            var u = rawUzivatele[i];
            uzivatele.push({ id: u.id || u.ID, name: u.name || u.jmeno || u.username });
        }
        for (var i = 0; i < rawNapoje.length; i++) {
            var n = rawNapoje[i];
            napoje.push({ id: n.id || n.ID, name: n.name || n.typ || n.type });
        }
 
        zobrazUzivatele();
 
        var posledni = nactiUzivatele();
        if (posledni) {
            for (var i = 0; i < uzivatele.length; i++) {
                if (String(uzivatele[i].id) === String(posledni.id)) {
                    vybratUzivatele(uzivatele[i]);
                    break;
                }
            }
        }
 
        if (navigator.onLine) odesliCoJeVeFronte();
 
        var fronta = getFrontu();
        if (fronta.length > 0) {
            document.getElementById("offline-info").style.display = "block";
            document.getElementById("offline-info").textContent = "Čeká na odeslání: " + fronta.length + "x";
        }
 
    } catch (e) {
        document.getElementById("seznam-uzivatelu").innerHTML = "<p style='color:red'>Chyba: " + e.message + "</p>";
    }
};
 
function zobrazUzivatele() {
    var div = document.getElementById("seznam-uzivatelu");
    div.innerHTML = "";
    var posledni = nactiUzivatele();
 
    for (var i = 0; i < uzivatele.length; i++) {
        var u = uzivatele[i];
        var btn = document.createElement("button");
        btn.className = "uzivatel-btn";
        btn.textContent = u.name;
        if (posledni && String(posledni.id) === String(u.id)) {
            btn.classList.add("posledni");
        }
        btn.onclick = (function(uzivatel) {
            return function() { vybratUzivatele(uzivatel); };
        })(u);
        div.appendChild(btn);
    }
}
 
function vybratUzivatele(uzivatel) {
    aktualniUzivatel = uzivatel;
    ulozUzivatele(uzivatel);
 
    var ulozene = nactiRozdelany(uzivatel.id);
    if (ulozene) {
        pocty = ulozene;
    } else {
        pocty = {};
        for (var i = 0; i < napoje.length; i++) {
            pocty[napoje[i].name] = 0;
        }
    }
 
    zobrazNapoje();
    document.getElementById("stranka-uzivatele").style.display = "none";
    document.getElementById("stranka-napoje").style.display = "block";
}
 
function zobrazNapoje() {
    document.getElementById("jmeno-uzivatele").textContent = aktualniUzivatel.name;
    var div = document.getElementById("seznam-napoju");
    div.innerHTML = "";
 
    for (var i = 0; i < napoje.length; i++) {
        var napoj = napoje[i];
        var pocet = pocty[napoj.name] || 0;
 
        var radek = document.createElement("div");
        radek.className = "napoj-radek" + (pocet > 0 ? " ma-hodnotu" : "");
        radek.id = "radek-" + i;
 
        var nazev = document.createElement("span");
        nazev.textContent = napoj.name;
 
        var stepper = document.createElement("div");
        stepper.className = "stepper";
 
        var minus = document.createElement("button");
        minus.textContent = "−";
        minus.onclick = (function(n, idx) {
            return function() { zmenPocet(n, idx, -1); };
        })(napoj.name, i);
 
        var hodnota = document.createElement("span");
        hodnota.id = "pocet-" + i;
        hodnota.textContent = pocet;
 
        var plus = document.createElement("button");
        plus.textContent = "+";
        plus.onclick = (function(n, idx) {
            return function() { zmenPocet(n, idx, 1); };
        })(napoj.name, i);
 
        stepper.appendChild(minus);
        stepper.appendChild(hodnota);
        stepper.appendChild(plus);
        radek.appendChild(nazev);
        radek.appendChild(stepper);
        div.appendChild(radek);
    }
 
    aktualizujCelkem();
}
 
function zmenPocet(nazev, i, zmena) {
    pocty[nazev] = (pocty[nazev] || 0) + zmena;
    if (pocty[nazev] < 0) pocty[nazev] = 0;
 
    document.getElementById("pocet-" + i).textContent = pocty[nazev];
 
    var radek = document.getElementById("radek-" + i);
    if (pocty[nazev] > 0) radek.classList.add("ma-hodnotu");
    else radek.classList.remove("ma-hodnotu");
 
    if (navigator.vibrate) navigator.vibrate(10);
 
    aktualizujCelkem();
    ulozRozdelany();
}
 
function aktualizujCelkem() {
    var celkem = 0;
    for (var klic in pocty) celkem += pocty[klic];
    document.getElementById("celkem").textContent = celkem;
    document.getElementById("tlacitko-ulozit").disabled = celkem === 0;
}
 
async function ulozit() {
    var btn = document.getElementById("tlacitko-ulozit");
    btn.disabled = true;
    btn.textContent = "Ukládám...";
 
    var data = {
        user: String(aktualniUzivatel.id),
        drinks: []
    };
    for (var i = 0; i < napoje.length; i++) {
        data.drinks.push({ type: napoje[i].name, value: pocty[napoje[i].name] || 0 });
    }
 
    try {
        await api("saveDrinks", "POST", data);
        toast("✓ Uloženo!", "#2d7a3a");
        sessionStorage.removeItem("rozdelany");
        for (var klic in pocty) pocty[klic] = 0;
        zobrazNapoje();
    } catch (e) {
        addDoFronty(data);
        toast("Offline - uloženo lokálně", "#a33");
        sessionStorage.removeItem("rozdelany");
        for (var klic in pocty) pocty[klic] = 0;
        zobrazNapoje();
    }
 
    btn.textContent = "Uložit";
    aktualizujCelkem();
}
 
function goBack() {
    document.getElementById("stranka-napoje").style.display = "none";
    document.getElementById("stranka-uzivatele").style.display = "block";
}
 
function otevritHistorii() {
    document.getElementById("stranka-napoje").style.display = "none";
    document.getElementById("stranka-historie").style.display = "block";
    nacistHistorii();
}
 
function zavritHistorii() {
    document.getElementById("stranka-historie").style.display = "none";
    document.getElementById("stranka-napoje").style.display = "block";
}
 
function predchoziMesic() {
    mesic--;
    if (mesic < 1) { mesic = 12; rok--; }
    nacistHistorii();
}
 
function dalsiMesic() {
    mesic++;
    if (mesic > 12) { mesic = 1; rok++; }
    nacistHistorii();
}
 
async function nacistHistorii() {
    var datum = new Date(rok, mesic - 1, 1);
    document.getElementById("nazev-mesice").textContent = datum.toLocaleString("cs-CZ", { month: "long", year: "numeric" });
 
    var div = document.getElementById("obsah-historie");
    div.innerHTML = "Načítám...";
 
    try {
        var data = await api("getSummaryOfDrinks&month=" + mesic + "&year=" + rok);
 
        if (!data || data.length === 0) {
            div.innerHTML = "<p>Žádné záznamy.</p>";
            return;
        }
 
        div.innerHTML = "";
        for (var i = 0; i < data.length; i++) {
            var uzivatel = data[i];
            var badges = "";
            if (uzivatel.drinks) {
                for (var j = 0; j < uzivatel.drinks.length; j++) {
                    var d = uzivatel.drinks[j];
                    badges += '<span class="napoj-badge">' + d.type + ': ' + d.total + '</span>';
                }
            }
            div.innerHTML += '<div class="history-uzivatel"><h3>' + (uzivatel.name || "?") + '</h3><div class="history-napoje">' + badges + '</div></div>';
        }
    } catch (e) {
        div.innerHTML = "<p style='color:red'>Chyba: " + e.message + "</p>";
    }
}
 