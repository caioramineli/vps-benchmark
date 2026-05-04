# ⚡ VPS Benchmark — Node.js Performance Suite

Ferramenta completa de benchmarking para VPS com logs detalhados, métricas de performance e relatórios HTML.

## 📦 Instalação

```bash
git clone <repo>
cd vps-benchmark
npm install
```

## 🚀 Uso

```bash
# Benchmark completo (CPU + Memória + Disco + Rede)
npm run benchmark
# ou
npm start

# Benchmarks individuais
npm run cpu       # Apenas CPU
npm run memory    # Apenas Memória
npm run disk      # Apenas Disco
npm run network   # Apenas Rede

# Gerar relatório HTML do último benchmark
npm run report
```

## 📊 O que é medido

### CPU
| Teste | Descrição |
|-------|-----------|
| Crivo de Eratóstenes | Primos até 100.000 |
| Fibonacci iterativo | n=40 |
| Ponto flutuante | 5 milhões de operações math |
| Multiplicação de matrizes | 200×200 |
| Ordenação | 500.000 elementos |
| Operações de string | 500K serialize/manipulate |
| JSON | 100K serialize/deserialize |
| Multi-core | Worker threads em todos os núcleos |

### Memória
| Teste | Descrição |
|-------|-----------|
| Alocação | Buffer de 256 MB |
| Leitura/Escrita | Sequencial 128 MB |
| Cópia | Buffer 64 MB |
| Float64Array | 64 MB typed array |
| GC Pressure | 500K alocações temporárias |

### Disco
| Teste | Descrição |
|-------|-----------|
| Escrita sequencial | 128 MB com fsync |
| Leitura sequencial | 128 MB |
| I/O aleatório | 1000 ops, blocos de 4KB (IOPS) |
| Arquivos pequenos | 1000 arquivos × 4KB |

### Rede
| Teste | Descrição |
|-------|-----------|
| DNS | Resolução para 4 hosts externos |
| Latência HTTP | HTTPS para Cloudflare, Google, GitHub, AWS |
| Download | Velocidade de download real |
| Concorrente | 10 requisições simultâneas |

## 📁 Saída

```
logs/
  benchmark-YYYY-MM-DDTHH-MM-SS.log   # Log texto completo
  benchmark-YYYY-MM-DDTHH-MM-SS.json  # Dados estruturados (JSON)

reports/
  report-YYYY-MM-DDTHH-MM-SS.html     # Relatório visual HTML
```

### Exemplo de log
```
[2024-01-15T10:23:45.123Z] [INFO ] [CPU       ] Crivo de Eratóstenes (primos até 100.000)...
[2024-01-15T10:23:45.234Z] [METR ] [CPU       ] Primos encontrados: 9592 primos
[2024-01-15T10:23:45.234Z] [METR ] [CPU       ] Tempo (Sieve): 45.23 ms [excellent]
```

## 🏆 Sistema de Score

Cada categoria retorna um score numérico baseado nos resultados. O **Score Total** é a soma de todos os scores e pode ser usado para comparar VPS diferentes ao longo do tempo.

## ⚙️ Requisitos

- Node.js >= 14
- Linux/macOS (Windows funciona parcialmente)
- ~500 MB de espaço em disco temporário

## 📝 Notas

- Arquivos temporários são criados em `os.tmpdir()` e removidos automaticamente
- O benchmark de rede requer acesso à internet
- Resultados podem variar com carga do sistema; execute sem outros processos pesados
