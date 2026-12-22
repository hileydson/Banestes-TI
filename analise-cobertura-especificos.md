# Cobertura do edital × banco de questões — Específicos (Analista TI – Desenvolvimento de Sistemas, cargo 04)

Base: edital 01/2027 (revisado em 10/11/2026), conteúdo programático do cargo 04, cruzado com as **1.375 questões de Específicos ativas** do banco (743 de provas reais, 632 autorais; as 108 inativadas por estarem fora do edital não entram). Questões criadas só no Firestore (tela Administração) não foram contadas.

Método: cada tópico do edital (~270 itens) foi buscado por palavras-chave no assunto e no enunciado das questões. Os tópicos com 0 ou 1 resultado foram conferidos um a um, lendo onde a palavra aparece. "Sem questão própria" quer dizer que o termo só aparece como alternativa ou na explicação de outra questão, nunca como o tema da pergunta. É uma classificação por texto: confere o que existe, não a qualidade de cada questão.

## Resposta curta

Quase todos os assuntos têm ao menos uma questão. As lacunas são de dois tipos:

1. **Tópicos do edital sem questão própria ou com uma só.**
2. **Tópicos com muitas questões, mas de versão antiga da norma**, que não treinam o que o edital pede (PMBOK 8, ITIL 5, ISO 27001/27002 atuais, CMMI v2.0, COBIT 2019). Este é o problema maior.

## Parte de desenvolvimento: onde está raso (análise complementar)

O cargo 04 inclui SO, redes e segurança no conteúdo programático, por isso aparecem lacunas de infra nas seções abaixo. Mas a parte de desenvolvimento merece uma análise própria. Aqui o problema não é ausência de assunto, e sim **profundidade**: a maioria dos temas tem 1 ou 2 questões.

**Linguagens do edital (PHP, Python, C, Java, C#, .NET):**

| Linguagem | Questões (aprox.) | O que falta |
|---|---|---|
| Java | ~50 | Concentradas em código básico (arrays, herança, sobrecarga, interfaces). Java moderno quase não aparece: generics (1), streams/lambda (1), coleções (1–2), Optional, records, concorrência em Java (0 como tema) |
| Python | 11 | Só o básico. Decoradores, geradores, gerenciadores de contexto, ambientes virtuais e OO avançada têm 1 questão ou nenhuma |
| C# / .NET | ~12 | ASP.NET Core / Web API / middleware (1–2), Entity Framework (1), delegates e eventos (0), coleções (0) |
| PHP | ~14 (4 em Programação, 10 em Web) | Muita pegadinha de função solta (`arsort`, `array_shift`, `setcookie`). Faltam OO em PHP (traits, namespaces), Composer, sessões |
| C | **4** | Só ponteiros, strings, passagem por valor e laço. Sem alocação dinâmica (malloc/free), structs, vetores × ponteiros, arquivos |

O edital cita C e C# com o mesmo peso de Java, mas o banco tem cerca de 12 vezes mais Java que C.

**Outros itens de desenvolvimento com 1 questão (ou 0):**
- **Acesso a banco de dados:** JDBC 6, ADO.NET 3, PDO 1, Entity Framework 1, JPA/Hibernate 1. ORM é pouco coberto frente ao que se usa na prática.
- **Frameworks JS do edital:** React 5, Angular 3, Vue 2, TypeScript 4, Node.js 4. Ficam em um nível introdutório (props, hooks, binding) sem chegar a roteamento, estado global, ciclo de vida, injeção de dependência ou testes.
- **Mobile:** o título do edital diz "web e mobile", mas só há PWA (1) e mobile-first (1). React Native: 0.
- **UX e usabilidade:** nenhuma questão dedicada (heurísticas de Nielsen, design de interação, prototipação). Acessibilidade tem 6, o que é bom.
- **Design de APIs:** paginação, idempotência, versionamento, OpenAPI, JWT e CORS têm 1 questão cada. Rate limiting: 0.
- **Testes automatizados:** JUnit e TDD ok (3–4), mas mocks/dublês 2, BDD 1, testes de contrato 0.
- **Princípios de OO:** SOLID está bem (5 questões, uma por letra); coesão, acoplamento e composição × herança têm 1 a 2.
- **Git:** 8 questões, mas GitFlow e pull request só 1 cada.

**Sobrepeso em material antigo ou fora do foco:**
- Cerca de 12 questões de SOAP, WSDL, UDDI, BPEL e WSIL (Arquitetura + Web) contra 5 de REST. O edital cita SOA e Web Services REST; SOAP/WS-* é legado.
- Questões de PHP/JS/CSS que testam sintaxe de função isolada, herdadas de provas antigas.
- Algoritmos clássicos (bubble sort, busca binária, árvore binária, Fibonacci): não estão no conteúdo programático do cargo 04.

**Bem cobertos em desenvolvimento:** DevOps e Kubernetes (45 questões, 1 por subtema, bem distribuídas), arquitetura de sistemas (DDD, eventos, microsserviços, resiliência, Saga, Outbox), SQL e transações, UML/BPMN/requisitos e Scrum.

## Questões por bloco do edital

| Bloco | Questões |
|---|---|
| Processo de desenvolvimento de software | 197 |
| Banco de dados | 173 |
| Segurança da informação | 149 |
| Gestão e governança de TI | 145 |
| Programação | 135 |
| Redes de computadores | 112 |
| Desenvolvimento web e mobile | 111 |
| Sistemas operacionais | 104 |
| Arquitetura de sistemas | 64 |
| Serviços e gerenciamento de redes | 60 |
| Computação em nuvem | 47 |
| DevOps e DevSecOps | 45 |
| Inglês técnico | 33 |

Nenhum bloco está vazio. Os mais fracos em volume são Inglês técnico, DevOps, Nuvem e Arquitetura, justamente os que têm mais questões autorais (e poucas de provas reais).

## 1. Sem questão própria (só citado de passagem)

| Tópico do edital | O que existe hoje |
|---|---|
| UTM | Nenhuma menção no banco |
| IPsec | Só como alternativa ou explicação (VPN, IPv6, HMAC); nenhuma pergunta sobre ele |
| NAC | Só dentro da questão de IEEE 802.1X |
| IAM | Só como "dica de prova" em outras questões |
| ISO/IEC 27035-1:2023 | Só citada em alternativa (a questão de incidentes é sobre NIST 800-61) |
| NoSQL de colunas largas (Cassandra, HBase) | Só aparece nas alternativas de "NoSQL – tipos" e "grafos" |
| React Native | Só como alternativa errada em "Angular e Vue" |
| Testes de sistema, desempenho, usabilidade e não funcionais | Só há PDS-010 (carga × estresse); testes de sistema só aparecem em explicações; usabilidade nunca é o tema |
| Redação técnica e normativa em TIC | Nenhuma questão |
| PAN/WPAN/WMAN/WWAN | Só 3 questões de classificação de redes tocam nisso |
| ZTNA e VPN-SSL | Só dentro de Zero Trust, Segmentação e VPN, sem pergunta própria |

## 2. Cobertura rasa (uma questão, ou duas muito parecidas)

- **Processo:** low-code/no-code (1), dicionário de dados (1), testes de segurança (1), ISO 25010:2024 (poucas, e uma delas ainda cita a ISO 9126), versionamento semântico (2).
- **Programação:** uso responsável de IA no código (1), GitFlow e pull request (2).
- **Banco de dados:** PL/pgSQL (1), H2 (1), data lake (1, dividida com DW e data mart), NoSQL chave-valor (1), CTE (2).
- **Web:** versionamento de APIs (1), OpenAPI/Swagger (1), mobile-first (1), NBR 17225:2025 (1), Vue.js (2), idempotência (2 de REST), Bootstrap 5 (poucas).
- **Arquitetura:** cloud-native (1), arquitetura hexagonal (1), API Gateway (1), Service Discovery (1), cliente-servidor (sem tópico próprio; só dentro de multicamadas e objetos distribuídos).
- **DevOps:** blue/green (1), canary (1), observabilidade (2).
- **SO:** hardening (1), Windows 11 / Server 2019/2022 (poucas e quase todas de comandos soltos).
- **Redes e serviços:** NFV (1), comutação de circuitos/pacotes/células (1), RFC 2544/2889 (2), Grafana (só dentro de "Prometheus e Grafana"), Fluentd (1), IIS (2).
- **Segurança:** SSO e OIDC (1 cada), ISO 27017 (1), defesa em profundidade (1), ANPD (1), anonimização × pseudonimização (1), LGPD no Poder Público (1), SIEM e SOC (1–2).
- **Nuvem:** governança de nuvem (2), controle de custos (2).

## 3. Versão desatualizada: o risco maior

Julgado pelos títulos dos assuntos e por buscas de termos próprios de cada versão. Não li as 1.375 questões, então os números são aproximados.

| Edital pede | Banco tem |
|---|---|
| **PMBOK 8ª edição** | 22 assuntos de PMBOK, todos do PMBOK 4 ou 5 (áreas de conhecimento, grupos de processos). Nenhum sobre as edições 7 ou 8 |
| **ITIL versão 5** | ~35 questões de ITIL v3 (ciclo de vida do serviço) e ~9 que tocam ITIL 4. Nenhuma de ITIL 5 |
| **COBIT 2019** | 5 assuntos de COBIT 2019 contra ~17 de COBIT 4.1 e 5 |
| **ISO/IEC 27001:2024 e 27002:2022** | Só 1 questão (SEG-001) trata da 27002:2022, que reorganizou os controles em 4 temas. As outras ~25 de 27001/27002 seguem a lógica da versão 2013 (domínios, "política de segurança") |
| **CMMI-DEV v2.0** | 2 questões de CMMI v2. As outras ~20 são do modelo 1.3 (níveis de maturidade, representação contínua e por estágios) |

Observação sobre ITIL 5 e PMBOK 8: não conheço bem o conteúdo dessas duas versões, então o ideal é conferir o conteúdo oficial antes de escrever as questões novas.

Isso importa porque o edital cobra a norma pela versão citada, e as bancas costumam trocar a pergunta quando a estrutura muda. Estudar só as questões antigas deixa o candidato preparado para a versão que saiu de moda.

## 4. Bem coberto

Scrum/Kanban/XP, UML e BPMN, requisitos, testes de unidade/caixa-branca/caixa-preta, SQL, transações, normalização, window functions, Oracle e PostgreSQL, Java/PHP/Python/C#, REST/SOAP/XML, DDD, mensageria e circuit breaker, Docker/Kubernetes, processos/threads/memória/deadlock, Linux e Active Directory, TCP/IP, IPv4/IPv6, VLAN, OSPF/BGP, SNMP, VoIP/SIP, Zabbix, ELK, firewall/IDS/IPS, criptografia, hash, OWASP Top 10, LGPD (conceitos e agentes), Git.

## 5. Sugestão de ordem para preencher

1. **Atualizar as normas:** PMBOK 8, ITIL 5, COBIT 2019, ISO 27001:2024/27002:2022 e CMMI v2.0 (cerca de 30 a 40 questões novas).
2. **Criar questões próprias** para os tópicos da seção 1 (cerca de 20 a 25).
3. **Reforçar** com 1 ou 2 questões extras os itens da seção 2 que são mais prováveis em prova: OIDC/SSO, ANPD, versionamento e OpenAPI, blue/green/canary, hexagonal/API Gateway, GitFlow.
