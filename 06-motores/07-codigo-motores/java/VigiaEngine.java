// Motor VIGIA en Java 400.07UI.
// Mismo contrato que JavaScript, Python y C++: operacion y parametros
// clave=valor por linea de comandos, respuesta JSON en una linea.
// Compilar y correr: javac VigiaEngine.java && java VigiaEngine distancia_gps lat1=18.42 lon1=-69.93 lat2=18.48 lon2=-69.90
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

public class VigiaEngine {
    static double num(Map<String, String> p, String clave) {
        try { return Double.parseDouble(p.getOrDefault(clave, "0")); }
        catch (Exception e) { return 0; }
    }
    static double r2(double v) { return Math.round(v * 100.0) / 100.0; }
    static String normalizar(String texto) {
        String sinAcentos = Normalizer.normalize(texto == null ? "" : texto, Normalizer.Form.NFD)
            .replaceAll("\\p{M}", "").toLowerCase();
        return sinAcentos.replaceAll("[^a-z0-9]+", " ").trim();
    }
    static int distanciaEdicion(String a, String b) {
        int[][] d = new int[a.length() + 1][b.length() + 1];
        for (int i = 0; i <= a.length(); i++) d[i][0] = i;
        for (int j = 0; j <= b.length(); j++) d[0][j] = j;
        for (int i = 1; i <= a.length(); i++) {
            for (int j = 1; j <= b.length(); j++) {
                d[i][j] = Math.min(Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1),
                    d[i - 1][j - 1] + (a.charAt(i - 1) == b.charAt(j - 1) ? 0 : 1));
            }
        }
        return d[a.length()][b.length()];
    }
    static int puntuar(String consulta, String texto) {
        String hay = normalizar(texto);
        String[] q = normalizar(consulta).split(" ");
        String[] palabras = hay.split(" ");
        if (hay.isEmpty() || q.length == 0 || q[0].isEmpty()) return 0;
        int puntos = hay.contains(String.join(" ", q)) ? 12 : 0;
        for (String token : q) {
            boolean exacta = false, contiene = hay.contains(token), prefijo = false, parecida = false;
            for (String palabra : palabras) {
                if (palabra.equals(token)) exacta = true;
                if (palabra.startsWith(token) || token.startsWith(palabra)) prefijo = true;
                if (token.length() >= 5 && distanciaEdicion(token, palabra) <= (token.length() >= 8 ? 2 : 1)) parecida = true;
            }
            if (exacta) puntos += 6;
            else if (contiene) puntos += 4;
            else if (prefijo) puntos += 3;
            else if (parecida) puntos += 2;
        }
        return puntos;
    }
    static String json(String texto) {
        return "\"" + texto.replace("\\", "\\\\").replace("\"", "\\\"") + "\"";
    }
    public static void main(String[] args) {
        if (args.length < 1) {
            System.out.println("{\"ok\":false,\"error\":\"Falta la operacion\"}");
            return;
        }
        String op = args[0];
        Map<String, String> p = new HashMap<>();
        List<String> textos = new ArrayList<>();
        for (int i = 1; i < args.length; i++) {
            int corte = args[i].indexOf('=');
            if (corte < 0) continue;
            String clave = args[i].substring(0, corte), valor = args[i].substring(corte + 1);
            if (clave.equals("texto")) textos.add(valor); else p.put(clave, valor);
        }
        String resultado;
        switch (op) {
            case "ping":
                resultado = "{}";
                break;
            case "distancia_gps": {
                double dLat = Math.toRadians(num(p, "lat2") - num(p, "lat1"));
                double dLon = Math.toRadians(num(p, "lon2") - num(p, "lon1"));
                double a = Math.pow(Math.sin(dLat / 2), 2)
                    + Math.cos(Math.toRadians(num(p, "lat1"))) * Math.cos(Math.toRadians(num(p, "lat2")))
                    * Math.pow(Math.sin(dLon / 2), 2);
                double metros = 2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(a)));
                resultado = "{\"metros\":" + r2(metros) + ",\"kilometros\":" + r2(metros / 1000) + "}";
                break;
            }
            case "cubicacion": {
                double cantidad = Math.max(1, num(p, "cantidad") == 0 ? 1 : num(p, "cantidad"));
                double area = num(p, "largo") * num(p, "ancho");
                resultado = "{\"area\":" + r2(area * cantidad) + ",\"volumen\":"
                    + r2(area * num(p, "alto") * cantidad) + ",\"cantidad\":" + cantidad + "}";
                break;
            }
            case "presupuesto": {
                double presupuestado = num(p, "presupuestado"), gastado = num(p, "gastado");
                resultado = "{\"restante\":" + r2(presupuestado - gastado) + ",\"porcentaje\":"
                    + (presupuestado > 0 ? r2(gastado / presupuestado * 100) : 0)
                    + ",\"excedido\":" + (gastado > presupuestado) + "}";
                break;
            }
            case "penalidad": {
                double monto = num(p, "monto");
                long dias = Math.max(0, (long) Math.floor(num(p, "dias")));
                double porcentaje = num(p, "porcentajeDia") == 0 ? 0.1 : num(p, "porcentajeDia");
                double porDia = monto * porcentaje / 100;
                resultado = "{\"porDia\":" + r2(porDia) + ",\"acumulada\":"
                    + r2(Math.min(monto, porDia * dias)) + ",\"dias\":" + dias + "}";
                break;
            }
            case "avance": {
                double total = num(p, "total");
                resultado = "{\"porcentaje\":"
                    + (total > 0 ? r2(Math.min(100, num(p, "completado") / total * 100)) : 0) + "}";
                break;
            }
            case "rendimiento": {
                double horas = num(p, "horas");
                resultado = "{\"porHora\":" + (horas > 0 ? r2(num(p, "cantidad") / horas) : 0) + "}";
                break;
            }
            case "buscar": {
                List<Integer> orden = new ArrayList<>();
                for (int i = 0; i < textos.size(); i++) orden.add(i);
                orden.sort((a, b) -> puntuar(p.getOrDefault("q", ""), textos.get(b))
                    - puntuar(p.getOrDefault("q", ""), textos.get(a)));
                StringBuilder sb = new StringBuilder("{\"resultados\":[");
                for (int i = 0; i < orden.size(); i++) {
                    int indice = orden.get(i);
                    if (i > 0) sb.append(",");
                    sb.append("{\"indice\":").append(indice)
                      .append(",\"texto\":").append(json(textos.get(indice)))
                      .append(",\"puntaje\":").append(puntuar(p.getOrDefault("q", ""), textos.get(indice)))
                      .append("}");
                }
                resultado = sb.append("]}").toString();
                break;
            }
            default:
                System.out.println("{\"ok\":false,\"error\":" + json("Operacion no valida: " + op) + "}");
                return;
        }
        System.out.println("{\"ok\":true,\"engine\":\"java\",\"op\":" + json(op)
            + ",\"result\":" + resultado + "}");
    }
}
