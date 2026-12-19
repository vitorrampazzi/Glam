-- Estrutura inicial do banco da Glam.
-- Compatível com MySQL 8.4 e com TiDB 8.5 (TiDB Cloud). No TiDB as restrições
-- CHECK ficam desligadas por padrão, então a API valida tudo antes de gravar;
-- os CHECK daqui são uma segunda proteção onde o banco os aplica.
-- Datas e horas (DATETIME) são sempre gravadas em UTC.

CREATE TABLE categorias (
  id VARCHAR(20) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  nome VARCHAR(40) NOT NULL,
  ordem TINYINT UNSIGNED NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_categorias_ordem (ordem)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE profissionais (
  id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  categoria_id VARCHAR(20) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  nome VARCHAR(80) NOT NULL,
  avaliacao DECIMAL(2,1) NOT NULL,
  preco_medio DECIMAL(8,2) NOT NULL,
  -- Endereço do estabelecimento; NULL quando só atende em domicílio.
  endereco VARCHAR(160) NULL,
  bio VARCHAR(600) NOT NULL,
  foto VARCHAR(160) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  -- Ordem de exibição (a "relevância" do catálogo).
  ordem SMALLINT UNSIGNED NOT NULL,
  -- Todos os profissionais de hoje são de demonstração.
  ficticio BOOLEAN NOT NULL DEFAULT TRUE,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  criado_em DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  atualizado_em DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_profissionais_ordem (ordem),
  KEY ix_profissionais_categoria (categoria_id, ativo, ordem),
  CONSTRAINT fk_profissionais_categoria FOREIGN KEY (categoria_id) REFERENCES categorias (id),
  CONSTRAINT ck_profissionais_avaliacao CHECK (avaliacao BETWEEN 0 AND 5),
  CONSTRAINT ck_profissionais_preco CHECK (preco_medio >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE profissional_locais (
  profissional_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  local ENUM('domicilio', 'estabelecimento') NOT NULL,
  PRIMARY KEY (profissional_id, local),
  CONSTRAINT fk_profissional_locais_profissional FOREIGN KEY (profissional_id) REFERENCES profissionais (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE profissional_servicos (
  profissional_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  -- Identificador curto do serviço dentro do profissional (ex.: corte-feminino).
  id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  nome VARCHAR(80) NOT NULL,
  ordem TINYINT UNSIGNED NOT NULL,
  ativo BOOLEAN NOT NULL DEFAULT TRUE,
  PRIMARY KEY (profissional_id, id),
  UNIQUE KEY uq_profissional_servicos_ordem (profissional_id, ordem),
  UNIQUE KEY uq_profissional_servicos_nome (profissional_id, nome),
  CONSTRAINT fk_profissional_servicos_profissional FOREIGN KEY (profissional_id) REFERENCES profissionais (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE profissional_fotos (
  profissional_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  ordem TINYINT UNSIGNED NOT NULL,
  caminho VARCHAR(160) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  PRIMARY KEY (profissional_id, ordem),
  CONSTRAINT fk_profissional_fotos_profissional FOREIGN KEY (profissional_id) REFERENCES profissionais (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE usuarios (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  nome VARCHAR(60) NOT NULL,
  sobrenome VARCHAR(60) NOT NULL,
  -- Sempre normalizado (sem espaços nas pontas, minúsculas). Comparação exata.
  email VARCHAR(254) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  celular CHAR(11) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  nascimento DATE NOT NULL,
  -- Hash Argon2id no formato PHC. A senha nunca é gravada.
  senha_hash VARCHAR(255) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  -- O CPF é só conferido no cadastro e não é gravado.
  endereco_cep CHAR(8) CHARACTER SET ascii COLLATE ascii_bin NULL,
  endereco_logradouro VARCHAR(120) NULL,
  endereco_numero VARCHAR(10) NULL,
  endereco_complemento VARCHAR(60) NULL,
  endereco_bairro VARCHAR(60) NULL,
  endereco_cidade VARCHAR(60) NULL,
  endereco_uf CHAR(2) CHARACTER SET ascii COLLATE ascii_bin NULL,
  criado_em DATETIME(3) NOT NULL,
  atualizado_em DATETIME(3) NOT NULL,
  ultimo_login_em DATETIME(3) NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_usuarios_email (email),
  CONSTRAINT ck_usuarios_celular CHECK (celular REGEXP '^[0-9]{11}$'),
  CONSTRAINT ck_usuarios_endereco CHECK (
    (endereco_cep IS NULL AND endereco_logradouro IS NULL AND endereco_numero IS NULL AND endereco_complemento IS NULL
      AND endereco_bairro IS NULL AND endereco_cidade IS NULL AND endereco_uf IS NULL)
    OR (endereco_cep REGEXP '^[0-9]{8}$' AND endereco_logradouro IS NOT NULL AND endereco_numero IS NOT NULL
      AND endereco_complemento IS NOT NULL AND endereco_bairro IS NOT NULL AND endereco_cidade IS NOT NULL
      AND endereco_uf REGEXP '^[A-Z]{2}$')
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE sessoes (
  -- SHA-256 (hexadecimal) do token do cookie. O token em si nunca é gravado.
  id CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  usuario_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  criado_em DATETIME(3) NOT NULL,
  renovado_em DATETIME(3) NOT NULL,
  -- Expira por inatividade (renovado a cada uso, no máximo uma vez por dia).
  expira_em DATETIME(3) NOT NULL,
  -- Limite absoluto, mesmo com uso contínuo.
  expira_absoluta_em DATETIME(3) NOT NULL,
  PRIMARY KEY (id),
  KEY ix_sessoes_usuario (usuario_id),
  KEY ix_sessoes_expira (expira_em),
  CONSTRAINT fk_sessoes_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE agendamentos (
  id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  usuario_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  profissional_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  servico_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  -- Nome do serviço no momento da reserva, para o histórico não mudar.
  servico_nome VARCHAR(80) NOT NULL,
  -- Data e horário de São Paulo, como o cliente escolheu.
  data DATE NOT NULL,
  horario TIME NOT NULL,
  local ENUM('domicilio', 'estabelecimento') NOT NULL,
  endereco_cep CHAR(8) CHARACTER SET ascii COLLATE ascii_bin NULL,
  endereco_logradouro VARCHAR(120) NULL,
  endereco_numero VARCHAR(10) NULL,
  endereco_complemento VARCHAR(60) NULL,
  endereco_bairro VARCHAR(60) NULL,
  endereco_cidade VARCHAR(60) NULL,
  endereco_uf CHAR(2) CHARACTER SET ascii COLLATE ascii_bin NULL,
  para_quem VARCHAR(121) NOT NULL,
  status ENUM('confirmado', 'cancelado') NOT NULL DEFAULT 'confirmado',
  criado_em DATETIME(3) NOT NULL,
  cancelado_em DATETIME(3) NULL,
  -- 1 enquanto confirmado e NULL quando cancelado: o índice único abaixo
  -- impede dois agendamentos confirmados no mesmo horário do mesmo profissional
  -- e deixa o horário livre de novo depois de um cancelamento.
  vaga_ativa TINYINT AS (IF(status = 'confirmado', 1, NULL)) STORED,
  PRIMARY KEY (id),
  UNIQUE KEY uq_agendamentos_vaga (profissional_id, data, horario, vaga_ativa),
  KEY ix_agendamentos_usuario (usuario_id, data, horario),
  CONSTRAINT fk_agendamentos_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE,
  CONSTRAINT fk_agendamentos_servico FOREIGN KEY (profissional_id, servico_id)
    REFERENCES profissional_servicos (profissional_id, id),
  CONSTRAINT ck_agendamentos_horario CHECK (MINUTE(horario) = 0 AND SECOND(horario) = 0),
  CONSTRAINT ck_agendamentos_endereco CHECK (
    (local = 'estabelecimento' AND endereco_cep IS NULL AND endereco_logradouro IS NULL AND endereco_numero IS NULL
      AND endereco_complemento IS NULL AND endereco_bairro IS NULL AND endereco_cidade IS NULL AND endereco_uf IS NULL)
    OR (local = 'domicilio' AND endereco_cep REGEXP '^[0-9]{8}$' AND endereco_logradouro IS NOT NULL
      AND endereco_numero IS NOT NULL AND endereco_complemento IS NOT NULL AND endereco_bairro IS NOT NULL
      AND endereco_cidade IS NOT NULL AND endereco_uf REGEXP '^[A-Z]{2}$')
  ),
  CONSTRAINT ck_agendamentos_cancelamento CHECK ((status = 'cancelado') = (cancelado_em IS NOT NULL))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE limites_tentativas (
  -- HMAC-SHA256 (hexadecimal) de ação + sujeito + janela. IP e e-mail não são gravados.
  chave CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  contagem INT UNSIGNED NOT NULL,
  expira_em DATETIME(3) NOT NULL,
  PRIMARY KEY (chave),
  KEY ix_limites_tentativas_expira (expira_em)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
