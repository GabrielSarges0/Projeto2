# Fundação Manuel Cruz - Sistema de Gestão Financeira e Patrimonial (Projeto 2)

Sistema integrado para gestão patrimonial e financeira da **Fundação Manuel Cruz**, com controle de imóveis, inquilinos, receitas de aluguéis e despesas operacionais (manutenção, reformas, serviços).

---

## 🏛️ Arquitetura

O projeto é dividido em uma arquitetura desacoplada:

- **Backend (`/backend`)**:
  - **Framework**: Spring Boot 4 (Java 21).
  - **Persistência**: Spring Data JPA com Hibernate.
  - **Banco de Dados**: PostgreSQL no Neon (projeto `projeto2-fmc`, schema `projeto2`) em produção; H2 em modo arquivo (`./data/projeto2`) só para rodar localmente.
  - **Migrações**: Flyway (`db/migration/V3`…`V9`). V6–V9: prazo dos lembretes, situação dos imóveis, tabela `app_record` (módulos compartilhados) e dados iniciais.
  - **Segurança**: Spring Security com CORS configurado para Next.js.
  - **Validações**: Bean Validation com validador de CPF/CNPJ brasileiro.

- **Frontend (`/frontend`)**:
  - **Framework**: Next.js 16 (App Router) + React 19 + TypeScript.
  - **Estilização**: CSS Modules + Tailwind CSS v4.
  - **Ícones**: Lucide React.
  - **Módulos**: Painel, Clientes, Imóveis, Documentos (com formulários/modelos e formatação editável), Financeiro (com lembretes e histórico), Ministério Público, Funcionários, Estoque, Alertas de prazo, Equipe (níveis de acesso) e Perfil.

## ☁️ Produção (nada depende de computador local)

| Parte | Onde roda | Como publica |
|---|---|---|
| Frontend (`/frontend`) | Vercel | A cada push na `main` (integração Vercel ↔ GitHub, *Root Directory* = `frontend`) |
| Backend (`/backend`) | Render, plano free (`render.yaml`, `backend/Dockerfile`) | A cada push na `main` que altere `backend/` |
| Banco | Neon `projeto2-fmc` (aws-us-east-1, org Gabriel), banco `projeto2`, schema `projeto2`, usuário `projeto2_app` | Migrations Flyway rodam ao iniciar o backend |

- O backend usa o perfil `prod` (`application-prod.properties`) e lê `DATABASE_URL`, `DATABASE_USER`, `DATABASE_PASSWORD`, `APP_ADMIN_USER` e `APP_ADMIN_PASSWORD` do Render — nunca do Git.
- **Login:** o painel aceita **qualquer conta** (e-mail válido + senha de 6+ caracteres) em `/login` ou `/cadastro`. O backend devolve um token assinado (12 h) que o frontend guarda só na aba aberta (`sessionStorage`); toda a API exige esse token (`Authorization: Bearer …`). A senha não é armazenada — o login serve para identificar quem fez cada ação. O usuário técnico `APP_ADMIN_*` continua aceito via HTTP Basic para scripts.
- **Níveis de acesso:** cada conta tem um papel, guardado na tabela `app_user` (migration V10):
  | Papel | Pode |
  |---|---|
  | Gerente | Tudo, inclusive a tela **Equipe** (mudar papel, desativar/reativar contas) |
  | Administrador | Cadastrar, editar, excluir, aprovar justificativas e mudar a formatação dos modelos |
  | Funcionário | Consultar (sem dados pessoais), registrar ponto, enviar justificativas e documentos, dar baixa no estoque |

  **Dados pessoais** — clientes (inquilinos e fiadores), cadastro, ponto e justificativas da equipe — só Gerente e Administrador leem (a ficha da equipe, `team-profiles`, só o Gerente). No **Registro de presença** o funcionário escolhe o nome e confirma o CPF; o servidor confere o CPF, devolve só os pontos e justificativas dele e grava o ponto com a própria hora, no fuso `APP_TIME_ZONE` (padrão `America/Recife`) — `/api/v1/staff`, até 10 tentativas por minuto por funcionário.

  **Documentos pessoais** ficam fora da lista do Funcionário: categorias Documento Pessoal, Contrato, Recibo e Justificativa; pastas Documentos de Clientes, Contratos de Aluguel e Funcionários e Justificativas (com subpastas); e documentos ligados a um cliente. Ele continua enviando documentos, mas não troca o arquivo de um documento existente.

  A **primeira conta** a entrar vira Gerente; as seguintes entram como Funcionário. E-mails em `APP_MANAGER_EMAILS` (separados por vírgula) sempre entram como Gerente. O sistema não deixa ficar sem nenhum Gerente ativo, e mudanças de papel valem na hora.
- **Modo de teste do MVP (ligado em produção):** com `APP_ALL_MANAGERS=true` (padrão do perfil `prod`), toda conta entra e vale como **Gerente**, com acesso a tudo. Depois do teste, defina `APP_ALL_MANAGERS=false` no Render para os papéis voltarem a valer.
- **Alertas de prazo** (`/alertas`): lembretes, contratos a vencer, envios ao MP, estoque abaixo do mínimo e justificativas pendentes. Cada conta escolhe o que ver e com quantos dias de antecedência; a escolha fica salva na conta (`/api/v1/auth/me/preferences`). Envio por e-mail ainda depende de configurar um serviço de e-mail no servidor.
- **Formatação dos modelos** (`/documentos/modelos`, Gerente/Administrador): texto, cabeçalho, fonte, alinhamento e tamanho de cada modelo, com campos `{campo}` preenchidos pelo formulário. Cada documento gerado guarda uma cópia do texto: mudar o modelo depois não altera documentos já emitidos.
- `APP_TOKEN_SECRET` assina os tokens (o `render.yaml` gera um valor; sem ele, o backend deriva da `APP_ADMIN_PASSWORD`).
- O frontend lê a URL da API de `frontend/.env.production` (`NEXT_PUBLIC_API_URL`).
- No plano gratuito o Render hiberna após 15 min sem acesso: a primeira requisição depois disso leva ~1 min.

## 🌐 Acesso Online (Vercel)

- **Produção:** [https://projetocesarschool.vercel.app](https://projetocesarschool.vercel.app) (projeto `projeto_dois` na Vercel)
- **API:** [https://projeto2-fmc-api.onrender.com/actuator/health](https://projeto2-fmc-api.onrender.com/actuator/health)

## 💻 Editar de qualquer computador (GitHub Codespaces)

1. No GitHub: **Code → Codespaces → Create codespace on main**.
2. O `.devcontainer/` instala Java 21, Node 24 e as dependências; a cada início faz `git pull`.
3. Frontend com os dados reais: `cd frontend && npm run dev` (usa a API publicada, definida no secret `NEXT_PUBLIC_API_URL`).
4. Backend local: `cd backend && ./mvnw spring-boot:run` usa H2 local. Com `SPRING_PROFILES_ACTIVE=prod` usa o banco real e aplica nele as migrations pendentes.

Os segredos ficam em **Settings → Secrets and variables → Codespaces**: `NEXT_PUBLIC_API_URL`, `DATABASE_URL`, `DATABASE_USER`, `DATABASE_PASSWORD`, `APP_ADMIN_USER`, `APP_ADMIN_PASSWORD`.

---

## 🚀 Como Executar Localmente

### Opção 1: Inicialização em 1 Clique (Recomendado)
Execute no terminal na raiz de `ProjetoDois`:
```powershell
.\iniciar.ps1
```
*(Ou dê um duplo clique em `iniciar.bat` no Windows).*

Esse comando:
1. Sobe o backend Java em `http://localhost:8080`.
2. Sobe o frontend Next.js em `http://localhost:3000`.

### Opção 2: Manualmente em dois terminais

**Terminal 1 (Backend):**
```powershell
cd backend
.\mvnw spring-boot:run
```

**Terminal 2 (Frontend):**
```powershell
cd frontend
npm run dev
```

---

## 📡 Endpoints da API REST

Base URL: `http://localhost:8080/api/v1/financial`

| Método | Endpoint | Descrição |
|---|---|---|
| `GET` | `/summary?month={m}&year={y}` | Retorna total de receitas, despesas e saldo do mês |
| `GET` | `/movements?month={m}&year={y}` | Lista movimentações financeiras do mês |
| `POST` | `/incomes` | Registra nova receita de aluguel (com validação de CPF/CNPJ) |
| `POST` | `/expenses` | Registra nova saída/despesa operacional (prestador, reforma, etc.) |
| `DELETE` | `/transactions/{id}` | Exclui movimentação financeira por ID |
| `GET` | `/actuator/health` | Health check da aplicação (público) |
| `POST` | `/api/v1/auth/login` | Login aberto (público): `{email, password, name?}` → token |
| `GET` / `PUT` | `/api/v1/auth/me` | Usuário logado (com papel) / troca do nome de exibição |
| `PUT` | `/api/v1/auth/me/preferences` | Preferências da conta (ex.: alertas) |
| `GET` | `/api/v1/users` | Equipe (só Gerente) |
| `PUT` | `/api/v1/users/{email}/role`, `/api/v1/users/{email}/active` | Muda papel / desativa ou reativa conta (só Gerente) |
| `GET` `POST` / `PUT` | `/api/v1/properties`, `/api/v1/properties/{id}` | Imóveis (situação Ocupado/Disponível/Manutenção) |
| `GET` | `/api/v1/properties/metrics` | Contagem real por situação |
| `GET` `POST` / `PUT` `PATCH` `DELETE` | `/api/v1/reminders`, `/api/v1/reminders/{id}` | Lembretes com data limite (edição via `PUT`) |
| `GET` / `PUT` `DELETE` | `/api/v1/records/{coleção}`, `/api/v1/records/{coleção}/{id}` | Clientes, estoque, presença, documentos, envios ao MP e formatação dos modelos (`template-settings`) |

Regras de valores em entradas/saídas: nome com 3+ letras, CPF/CNPJ com dígitos válidos, imóvel cadastrado (`GERAL` para despesas sem imóvel), data entre 01/01/2000 e hoje, valor entre R$ 0,01 e R$ 1.000.000,00.

Todas as rotas `/api/**` (exceto o login) exigem `Authorization: Bearer <token>`. Leitura vale para qualquer papel; gravação e exclusão exigem Gerente ou Administrador, exceto o que o Funcionário pode fazer (ponto, justificativa nova, documento novo, retirada/descarte e baixa de estoque). Sem permissão a API responde `403`.

---

## 🧪 Testes Automatizados

- **Backend (JUnit 5 + Mockito)**:
  ```powershell
  cd backend
  .\mvnw test
  ```
- **Frontend (Lint & Typecheck)**:
  ```powershell
  cd frontend
  npm run lint
  npm run build
  ```

---

## 📁 Estrutura de Pastas

```text
ProjetoDois/
├── backend/            # Aplicação Spring Boot Java 21
│   ├── src/main/java/  # Código-fonte (Controllers, Services, Entidades, Validações)
│   ├── src/main/resources/ # Configurações (application.properties, migrations Flyway)
│   ├── src/test/java/  # Testes unitários e de integração
│   └── mvnw / pom.xml  # Maven Wrapper e dependências
├── frontend/           # Aplicação Web Next.js 16 + React 19
│   ├── src/app/        # Rotas da aplicação (dashboard, financeiro, módulos)
│   ├── src/components/ # Componentes reutilizáveis de UI
│   ├── src/lib/        # Cliente de API e tipos TypeScript
│   └── package.json    # Dependências Node.js
├── backups/            # Backups de releases anteriores e logs históricos
├── iniciar.ps1         # Script unificado de inicialização
├── iniciar.bat         # Atalho de inicialização para Windows
├── requests_R6_3.http  # Exemplos prontos de requisições HTTP para testes
└── VERSION             # Versão da release
```

