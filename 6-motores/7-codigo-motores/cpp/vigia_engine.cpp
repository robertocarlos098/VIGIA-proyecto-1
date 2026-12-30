// Motor VIGIA en C++ 400.07UI.
// Mismo contrato que JavaScript, Python y Java: operacion y parametros
// clave=valor por linea de comandos, respuesta JSON en una linea.
// Compilar y correr: g++ -std=c++17 -O2 vigia_engine.cpp -o vigia_engine
//   ./vigia_engine distancia_gps lat1=18.42 lon1=-69.93 lat2=18.48 lon2=-69.90
#include <algorithm>
#include <cctype>
#include <cmath>
#include <iostream>
#include <map>
#include <sstream>
#include <string>
#include <vector>

static double num(const std::map<std::string, std::string>& p, const std::string& clave) {
    auto it = p.find(clave);
    if (it == p.end()) return 0;
    try { return std::stod(it->second); } catch (...) { return 0; }
}
static double r2(double v) { return std::round(v * 100.0) / 100.0; }
static std::string reemplazar(std::string texto, const std::string& de, const std::string& a) {
    size_t pos = 0;
    while ((pos = texto.find(de, pos)) != std::string::npos) {
        texto.replace(pos, de.size(), a);
        pos += a.size();
    }
    return texto;
}
static std::string normalizar(std::string texto) {
    // Vocales acentuadas y ene en UTF-8, minusculas y mayusculas.
    const char* de[] = {"\xC3\xA1","\xC3\xA9","\xC3\xAD","\xC3\xB3","\xC3\xBA","\xC3\xB1","\xC3\xBC",
                        "\xC3\x81","\xC3\x89","\xC3\x8D","\xC3\x93","\xC3\x9A","\xC3\x91","\xC3\x9C"};
    const char* a[] = {"a","e","i","o","u","n","u","a","e","i","o","u","n","u"};
    for (int i = 0; i < 14; i++) texto = reemplazar(texto, de[i], a[i]);
    std::string limpio;
    for (unsigned char c : texto) {
        if (std::isalnum(c)) limpio += static_cast<char>(std::tolower(c));
        else limpio += ' ';
    }
    std::istringstream entrada(limpio);
    std::string palabra, salida;
    while (entrada >> palabra) {
        if (!salida.empty()) salida += ' ';
        salida += palabra;
    }
    return salida;
}
static std::vector<std::string> palabras(const std::string& texto) {
    std::istringstream entrada(normalizar(texto));
    std::vector<std::string> lista;
    std::string palabra;
    while (entrada >> palabra) lista.push_back(palabra);
    return lista;
}
static int distanciaEdicion(const std::string& a, const std::string& b) {
    std::vector<std::vector<int>> d(a.size() + 1, std::vector<int>(b.size() + 1, 0));
    for (size_t i = 0; i <= a.size(); i++) d[i][0] = static_cast<int>(i);
    for (size_t j = 0; j <= b.size(); j++) d[0][j] = static_cast<int>(j);
    for (size_t i = 1; i <= a.size(); i++) {
        for (size_t j = 1; j <= b.size(); j++) {
            d[i][j] = std::min({d[i - 1][j] + 1, d[i][j - 1] + 1,
                                d[i - 1][j - 1] + (a[i - 1] == b[j - 1] ? 0 : 1)});
        }
    }
    return d[a.size()][b.size()];
}
static int puntuar(const std::string& consulta, const std::string& texto) {
    std::string hay = normalizar(texto);
    std::vector<std::string> q = palabras(consulta);
    std::vector<std::string> lista = palabras(texto);
    if (hay.empty() || q.empty()) return 0;
    std::string frase;
    for (size_t i = 0; i < q.size(); i++) {
        if (i) frase += ' ';
        frase += q[i];
    }
    int puntos = hay.find(frase) != std::string::npos ? 12 : 0;
    for (const std::string& token : q) {
        bool exacta = false, prefijo = false, parecida = false;
        for (const std::string& palabra : lista) {
            if (palabra == token) exacta = true;
            if (palabra.rfind(token, 0) == 0 || token.rfind(palabra, 0) == 0) prefijo = true;
            if (token.size() >= 5 && distanciaEdicion(token, palabra) <= (token.size() >= 8 ? 2 : 1)) parecida = true;
        }
        if (exacta) puntos += 6;
        else if (hay.find(token) != std::string::npos) puntos += 4;
        else if (prefijo) puntos += 3;
        else if (parecida) puntos += 2;
    }
    return puntos;
}
static std::string json(const std::string& texto) {
    std::string salida = "\"";
    for (char c : texto) {
        if (c == '"' || c == '\\') salida += '\\';
        salida += c;
    }
    return salida + "\"";
}
int main(int argc, char* argv[]) {
    if (argc < 2) {
        std::cout << "{\"ok\":false,\"error\":\"Falta la operacion\"}\n";
        return 1;
    }
    std::string op = argv[1];
    std::map<std::string, std::string> p;
    std::vector<std::string> textos;
    for (int i = 2; i < argc; i++) {
        std::string arg = argv[i];
        size_t corte = arg.find('=');
        if (corte == std::string::npos) continue;
        std::string clave = arg.substr(0, corte), valor = arg.substr(corte + 1);
        if (clave == "texto") textos.push_back(valor);
        else p[clave] = valor;
    }
    std::ostringstream resultado;
    const double PI = 3.141592653589793;
    if (op == "ping") {
        resultado << "{}";
    } else if (op == "distancia_gps") {
        double dLat = (num(p, "lat2") - num(p, "lat1")) * PI / 180.0;
        double dLon = (num(p, "lon2") - num(p, "lon1")) * PI / 180.0;
        double a = std::pow(std::sin(dLat / 2), 2)
            + std::cos(num(p, "lat1") * PI / 180.0) * std::cos(num(p, "lat2") * PI / 180.0)
            * std::pow(std::sin(dLon / 2), 2);
        double metros = 2 * 6371000 * std::asin(std::min(1.0, std::sqrt(a)));
        resultado << "{\"metros\":" << r2(metros) << ",\"kilometros\":" << r2(metros / 1000) << "}";
    } else if (op == "cubicacion") {
        double cantidad = std::max(1.0, num(p, "cantidad") == 0 ? 1.0 : num(p, "cantidad"));
        double area = num(p, "largo") * num(p, "ancho");
        resultado << "{\"area\":" << r2(area * cantidad) << ",\"volumen\":"
                  << r2(area * num(p, "alto") * cantidad) << ",\"cantidad\":" << cantidad << "}";
    } else if (op == "presupuesto") {
        double presupuestado = num(p, "presupuestado"), gastado = num(p, "gastado");
        resultado << "{\"restante\":" << r2(presupuestado - gastado) << ",\"porcentaje\":"
                  << (presupuestado > 0 ? r2(gastado / presupuestado * 100) : 0)
                  << ",\"excedido\":" << (gastado > presupuestado ? "true" : "false") << "}";
    } else if (op == "penalidad") {
        double monto = num(p, "monto");
        long dias = std::max(0L, static_cast<long>(std::floor(num(p, "dias"))));
        double porcentaje = num(p, "porcentajeDia") == 0 ? 0.1 : num(p, "porcentajeDia");
        double porDia = monto * porcentaje / 100;
        resultado << "{\"porDia\":" << r2(porDia) << ",\"acumulada\":"
                  << r2(std::min(monto, porDia * dias)) << ",\"dias\":" << dias << "}";
    } else if (op == "avance") {
        double total = num(p, "total");
        resultado << "{\"porcentaje\":"
                  << (total > 0 ? r2(std::min(100.0, num(p, "completado") / total * 100)) : 0) << "}";
    } else if (op == "rendimiento") {
        double horas = num(p, "horas");
        resultado << "{\"porHora\":" << (horas > 0 ? r2(num(p, "cantidad") / horas) : 0) << "}";
    } else if (op == "buscar") {
        std::vector<int> orden;
        for (size_t i = 0; i < textos.size(); i++) orden.push_back(static_cast<int>(i));
        std::sort(orden.begin(), orden.end(), [&](int a, int b) {
            return puntuar(p["q"], textos[a]) > puntuar(p["q"], textos[b]);
        });
        resultado << "{\"resultados\":[";
        for (size_t i = 0; i < orden.size(); i++) {
            int indice = orden[i];
            if (i) resultado << ",";
            resultado << "{\"indice\":" << indice << ",\"texto\":" << json(textos[indice])
                      << ",\"puntaje\":" << puntuar(p["q"], textos[indice]) << "}";
        }
        resultado << "]}";
    } else {
        std::cout << "{\"ok\":false,\"error\":" << json("Operacion no valida: " + op) << "}\n";
        return 1;
    }
    std::cout << "{\"ok\":true,\"engine\":\"cpp\",\"op\":" << json(op)
              << ",\"result\":" << resultado.str() << "}\n";
    return 0;
}
