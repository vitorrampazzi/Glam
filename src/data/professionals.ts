import type { Professional } from '../types.js';

/**
 * Dados de demonstração (fictícios), herdados do protótipo de 2024.
 * Nomes, avaliações e preços não representam pessoas reais.
 * Fotos: as mesmas do protótipo, otimizadas em /public/img.
 */
export const PROFESSIONALS: readonly Professional[] = [
  {
    id: 'cabeleireiro-ana-silva',
    nome: 'Ana Silva',
    categoria: 'cabeleireiro',
    locais: [
      'domicilio',
      'estabelecimento'
    ],
    avaliacao: 4.9,
    precoMedio: 150,
    endereco: 'Rua Flores, 123, Centro',
    servicos: [
      'Corte feminino',
      'Tintura',
      'Escova'
    ],
    bio: 'Especialista em cortes e colorações, entrego estilo e confiança com cada transformação. Dedicação e amor pela beleza em cada fio.',
    foto: '/img/profissionais/cabeleireiro-ana-silva.webp',
    portfolio: [
      '/img/portfolio/cabeleireiro-ana-silva-1.webp',
      '/img/portfolio/cabeleireiro-ana-silva-2.webp',
      '/img/portfolio/cabeleireiro-ana-silva-3.webp',
      '/img/portfolio/cabeleireiro-ana-silva-4.webp'
    ]
  },
  {
    id: 'cabeleireiro-lucas-oliveira',
    nome: 'Lucas Oliveira',
    categoria: 'cabeleireiro',
    locais: [
      'domicilio'
    ],
    avaliacao: 4.7,
    precoMedio: 120,
    endereco: null,
    servicos: [
      'Corte masculino',
      'Penteado',
      'Hidratação'
    ],
    bio: 'Apaixonado por reinventar cabelos, minha missão é realçar a beleza única de cada cliente.',
    foto: '/img/profissionais/cabeleireiro-lucas-oliveira.webp',
    portfolio: [
      '/img/portfolio/cabeleireiro-lucas-oliveira-1.webp',
      '/img/portfolio/cabeleireiro-lucas-oliveira-2.webp',
      '/img/portfolio/cabeleireiro-lucas-oliveira-3.webp',
      '/img/portfolio/cabeleireiro-lucas-oliveira-4.webp'
    ]
  },
  {
    id: 'cabeleireiro-camila-pereira',
    nome: 'Camila Pereira',
    categoria: 'cabeleireiro',
    locais: [
      'estabelecimento'
    ],
    avaliacao: 4.8,
    precoMedio: 130,
    endereco: 'Avenida Paulista, 200, São Paulo',
    servicos: [
      'Corte feminino',
      'Alisamento',
      'Mechas'
    ],
    bio: 'Corte e coloração impecáveis, sempre buscando tendências e inovações para deixar você incrível.',
    foto: '/img/profissionais/cabeleireiro-camila-pereira.webp',
    portfolio: [
      '/img/portfolio/cabeleireiro-camila-pereira-1.webp',
      '/img/portfolio/cabeleireiro-camila-pereira-2.webp',
      '/img/portfolio/cabeleireiro-camila-pereira-3.webp',
      '/img/portfolio/cabeleireiro-camila-pereira-4.webp'
    ]
  },
  {
    id: 'cabeleireiro-rafael-santos',
    nome: 'Rafael Santos',
    categoria: 'cabeleireiro',
    locais: [
      'domicilio',
      'estabelecimento'
    ],
    avaliacao: 4.6,
    precoMedio: 110,
    endereco: 'Rua das Palmeiras, 45, Rio de Janeiro',
    servicos: [
      'Corte masculino',
      'Escova progressiva'
    ],
    bio: 'Transformo cabelos com técnica e paixão. Dedico-me a garantir a sua melhor versão.',
    foto: '/img/profissionais/cabeleireiro-rafael-santos.webp',
    portfolio: [
      '/img/portfolio/cabeleireiro-rafael-santos-1.webp',
      '/img/portfolio/cabeleireiro-rafael-santos-2.webp',
      '/img/portfolio/cabeleireiro-rafael-santos-3.webp',
      '/img/portfolio/cabeleireiro-rafael-santos-4.webp'
    ]
  },
  {
    id: 'cabeleireiro-juliana-lima',
    nome: 'Juliana Lima',
    categoria: 'cabeleireiro',
    locais: [
      'domicilio'
    ],
    avaliacao: 4.9,
    precoMedio: 170,
    endereco: null,
    servicos: [
      'Corte feminino',
      'Coloração',
      'Escova'
    ],
    bio: 'Corte preciso e personalizado, com foco no estilo que combina com você.',
    foto: '/img/profissionais/cabeleireiro-juliana-lima.webp',
    portfolio: [
      '/img/portfolio/cabeleireiro-juliana-lima-1.webp',
      '/img/portfolio/cabeleireiro-juliana-lima-2.webp',
      '/img/portfolio/cabeleireiro-juliana-lima-3.webp',
      '/img/portfolio/cabeleireiro-juliana-lima-4.webp'
    ]
  },
  {
    id: 'cabeleireiro-mariana-souza',
    nome: 'Mariana Souza',
    categoria: 'cabeleireiro',
    locais: [
      'domicilio',
      'estabelecimento'
    ],
    avaliacao: 4.8,
    precoMedio: 160,
    endereco: 'Rua Brasil, 80, Salvador',
    servicos: [
      'Corte infantil',
      'Tratamento capilar'
    ],
    bio: 'Criatividade e técnica se unem para transformar seu cabelo. Cada detalhe é importante.',
    foto: '/img/profissionais/cabeleireiro-mariana-souza.webp',
    portfolio: [
      '/img/portfolio/cabeleireiro-mariana-souza-1.webp',
      '/img/portfolio/cabeleireiro-mariana-souza-2.webp',
      '/img/portfolio/cabeleireiro-mariana-souza-3.webp',
      '/img/portfolio/cabeleireiro-mariana-souza-4.webp'
    ]
  },
  {
    id: 'cabeleireiro-carlos-andrade',
    nome: 'Carlos Andrade',
    categoria: 'cabeleireiro',
    locais: [
      'domicilio'
    ],
    avaliacao: 4.5,
    precoMedio: 140,
    endereco: null,
    servicos: [
      'Corte masculino',
      'Desenho de barba'
    ],
    bio: 'Especializado em cortes modernos e coloração, cuido do seu cabelo com profissionalismo.',
    foto: '/img/profissionais/cabeleireiro-carlos-andrade.webp',
    portfolio: [
      '/img/portfolio/cabeleireiro-carlos-andrade-1.webp',
      '/img/portfolio/cabeleireiro-carlos-andrade-2.webp',
      '/img/portfolio/cabeleireiro-carlos-andrade-3.webp',
      '/img/portfolio/cabeleireiro-carlos-andrade-4.webp'
    ]
  },
  {
    id: 'cabeleireiro-paula-mendes',
    nome: 'Paula Mendes',
    categoria: 'cabeleireiro',
    locais: [
      'domicilio',
      'estabelecimento'
    ],
    avaliacao: 4.7,
    precoMedio: 130,
    endereco: 'Avenida Atlântica, 300, Belo Horizonte',
    servicos: [
      'Corte feminino',
      'Tintura',
      'Hidratação'
    ],
    bio: 'Ofereço um serviço que vai além de um simples corte, trazendo confiança e estilo.',
    foto: '/img/profissionais/cabeleireiro-paula-mendes.webp',
    portfolio: [
      '/img/portfolio/cabeleireiro-paula-mendes-1.webp',
      '/img/portfolio/cabeleireiro-paula-mendes-2.webp',
      '/img/portfolio/cabeleireiro-paula-mendes-3.webp',
      '/img/portfolio/cabeleireiro-paula-mendes-4.webp'
    ]
  },
  {
    id: 'cabeleireiro-fernando-lopes',
    nome: 'Fernando Lopes',
    categoria: 'cabeleireiro',
    locais: [
      'estabelecimento'
    ],
    avaliacao: 4.6,
    precoMedio: 125,
    endereco: 'Rua Amazonas, 50, Curitiba',
    servicos: [
      'Corte masculino',
      'Penteado'
    ],
    bio: 'Corte, coloração e estilo com perfeição. Cada cliente merece o melhor.',
    foto: '/img/profissionais/cabeleireiro-fernando-lopes.webp',
    portfolio: [
      '/img/portfolio/cabeleireiro-fernando-lopes-1.webp',
      '/img/portfolio/cabeleireiro-fernando-lopes-2.webp',
      '/img/portfolio/cabeleireiro-fernando-lopes-3.webp',
      '/img/portfolio/cabeleireiro-fernando-lopes-4.webp'
    ]
  },
  {
    id: 'cabeleireiro-sofia-ribeiro',
    nome: 'Sofia Ribeiro',
    categoria: 'cabeleireiro',
    locais: [
      'domicilio'
    ],
    avaliacao: 4.9,
    precoMedio: 180,
    endereco: null,
    servicos: [
      'Corte feminino',
      'Alisamento',
      'Escova'
    ],
    bio: 'Meu trabalho é transformar cabelos, sempre focado na sua satisfação e estilo.',
    foto: '/img/profissionais/cabeleireiro-sofia-ribeiro.webp',
    portfolio: [
      '/img/portfolio/cabeleireiro-sofia-ribeiro-1.webp',
      '/img/portfolio/cabeleireiro-sofia-ribeiro-2.webp',
      '/img/portfolio/cabeleireiro-sofia-ribeiro-3.webp',
      '/img/portfolio/cabeleireiro-sofia-ribeiro-4.webp'
    ]
  },
  {
    id: 'barbeiro-joao-fernandes',
    nome: 'João Fernandes',
    categoria: 'barbeiro',
    locais: [
      'domicilio',
      'estabelecimento'
    ],
    avaliacao: 4.8,
    precoMedio: 90,
    endereco: 'Rua dos Anjos, 101, São Paulo',
    servicos: [
      'Corte masculino',
      'Barba'
    ],
    bio: 'Expert em cortes e barba, dedico-me a deixar você impecável com técnicas tradicionais e modernas.',
    foto: '/img/profissionais/barbeiro-joao-fernandes.webp',
    portfolio: [
      '/img/portfolio/barbeiro-joao-fernandes-1.webp',
      '/img/portfolio/barbeiro-joao-fernandes-2.webp',
      '/img/portfolio/barbeiro-joao-fernandes-3.webp',
      '/img/portfolio/barbeiro-joao-fernandes-4.webp'
    ]
  },
  {
    id: 'barbeiro-diego-santos',
    nome: 'Diego Santos',
    categoria: 'barbeiro',
    locais: [
      'domicilio'
    ],
    avaliacao: 4.9,
    precoMedio: 100,
    endereco: null,
    servicos: [
      'Corte masculino',
      'Sobrancelha'
    ],
    bio: 'Cortes e barbas sob medida, com atenção a cada detalhe. Seu visual é minha prioridade.',
    foto: '/img/profissionais/barbeiro-diego-santos.webp',
    portfolio: [
      '/img/portfolio/barbeiro-diego-santos-1.webp',
      '/img/portfolio/barbeiro-diego-santos-2.webp',
      '/img/portfolio/barbeiro-diego-santos-3.webp',
      '/img/portfolio/barbeiro-diego-santos-4.webp'
    ]
  },
  {
    id: 'barbeiro-renato-lima',
    nome: 'Renato Lima',
    categoria: 'barbeiro',
    locais: [
      'estabelecimento'
    ],
    avaliacao: 4.7,
    precoMedio: 85,
    endereco: 'Rua das Flores, 300, Rio de Janeiro',
    servicos: [
      'Corte masculino',
      'Desenho de barba'
    ],
    bio: 'Barbearia é arte, e meu trabalho é esculpir o melhor visual para você.',
    foto: '/img/profissionais/barbeiro-renato-lima.webp',
    portfolio: [
      '/img/portfolio/barbeiro-renato-lima-1.webp',
      '/img/portfolio/barbeiro-renato-lima-2.webp',
      '/img/portfolio/barbeiro-renato-lima-3.webp',
      '/img/portfolio/barbeiro-renato-lima-4.webp'
    ]
  },
  {
    id: 'barbeiro-eduardo-mendes',
    nome: 'Eduardo Mendes',
    categoria: 'barbeiro',
    locais: [
      'domicilio'
    ],
    avaliacao: 4.6,
    precoMedio: 95,
    endereco: null,
    servicos: [
      'Corte masculino',
      'Barba'
    ],
    bio: 'Domino técnicas clássicas e contemporâneas para cortes e barbas de alto nível.',
    foto: '/img/profissionais/barbeiro-eduardo-mendes.webp',
    portfolio: [
      '/img/portfolio/barbeiro-eduardo-mendes-1.webp',
      '/img/portfolio/barbeiro-eduardo-mendes-2.webp',
      '/img/portfolio/barbeiro-eduardo-mendes-3.webp',
      '/img/portfolio/barbeiro-eduardo-mendes-4.webp'
    ]
  },
  {
    id: 'barbeiro-matheus-souza',
    nome: 'Matheus Souza',
    categoria: 'barbeiro',
    locais: [
      'domicilio',
      'estabelecimento'
    ],
    avaliacao: 4.9,
    precoMedio: 110,
    endereco: 'Avenida Brasil, 200, Belo Horizonte',
    servicos: [
      'Corte masculino',
      'Coloração de barba'
    ],
    bio: 'Cortes e barbas feitos com precisão e estilo. Dedicação total para cada cliente.',
    foto: '/img/profissionais/barbeiro-matheus-souza.webp',
    portfolio: [
      '/img/portfolio/barbeiro-matheus-souza-1.webp',
      '/img/portfolio/barbeiro-matheus-souza-2.webp',
      '/img/portfolio/barbeiro-matheus-souza-3.webp',
      '/img/portfolio/barbeiro-matheus-souza-4.webp'
    ]
  },
  {
    id: 'barbeiro-ricardo-alves',
    nome: 'Ricardo Alves',
    categoria: 'barbeiro',
    locais: [
      'estabelecimento'
    ],
    avaliacao: 4.8,
    precoMedio: 105,
    endereco: 'Rua Minas Gerais, 77, Salvador',
    servicos: [
      'Corte masculino',
      'Desenho de barba'
    ],
    bio: 'Especialista em detalhes, faço cortes e barbas que elevam sua confiança.',
    foto: '/img/profissionais/barbeiro-ricardo-alves.webp',
    portfolio: [
      '/img/portfolio/barbeiro-ricardo-alves-1.webp',
      '/img/portfolio/barbeiro-ricardo-alves-2.webp',
      '/img/portfolio/barbeiro-ricardo-alves-3.webp',
      '/img/portfolio/barbeiro-ricardo-alves-4.webp'
    ]
  },
  {
    id: 'barbeiro-felipe-costa',
    nome: 'Felipe Costa',
    categoria: 'barbeiro',
    locais: [
      'domicilio'
    ],
    avaliacao: 4.7,
    precoMedio: 100,
    endereco: null,
    servicos: [
      'Corte masculino',
      'Sobrancelha'
    ],
    bio: 'Com estilo e técnica, ofereço um serviço de barbearia premium no conforto da sua casa.',
    foto: '/img/profissionais/barbeiro-felipe-costa.webp',
    portfolio: [
      '/img/portfolio/barbeiro-felipe-costa-1.webp',
      '/img/portfolio/barbeiro-felipe-costa-2.webp',
      '/img/portfolio/barbeiro-felipe-costa-3.webp',
      '/img/portfolio/barbeiro-felipe-costa-4.webp'
    ]
  },
  {
    id: 'barbeiro-thiago-gomes',
    nome: 'Thiago Gomes',
    categoria: 'barbeiro',
    locais: [
      'domicilio',
      'estabelecimento'
    ],
    avaliacao: 4.5,
    precoMedio: 90,
    endereco: 'Rua Nova, 102, Recife',
    servicos: [
      'Corte masculino',
      'Barba'
    ],
    bio: 'Cortes masculinos e barbas personalizadas com paixão e precisão.',
    foto: '/img/profissionais/barbeiro-thiago-gomes.webp',
    portfolio: [
      '/img/portfolio/barbeiro-thiago-gomes-1.webp',
      '/img/portfolio/barbeiro-thiago-gomes-2.webp',
      '/img/portfolio/barbeiro-thiago-gomes-3.webp',
      '/img/portfolio/barbeiro-thiago-gomes-4.webp'
    ]
  },
  {
    id: 'barbeiro-gabriel-martins',
    nome: 'Gabriel Martins',
    categoria: 'barbeiro',
    locais: [
      'domicilio'
    ],
    avaliacao: 4.9,
    precoMedio: 110,
    endereco: null,
    servicos: [
      'Corte masculino',
      'Coloração de barba'
    ],
    bio: 'O visual perfeito começa com um corte impecável. Faço questão de entregar sempre o melhor.',
    foto: '/img/profissionais/barbeiro-gabriel-martins.webp',
    portfolio: [
      '/img/portfolio/barbeiro-gabriel-martins-1.webp',
      '/img/portfolio/barbeiro-gabriel-martins-2.webp',
      '/img/portfolio/barbeiro-gabriel-martins-3.webp',
      '/img/portfolio/barbeiro-gabriel-martins-4.webp'
    ]
  },
  {
    id: 'barbeiro-andre-pereira',
    nome: 'André Pereira',
    categoria: 'barbeiro',
    locais: [
      'domicilio',
      'estabelecimento'
    ],
    avaliacao: 4.6,
    precoMedio: 80,
    endereco: 'Rua das Palmeiras, 12, Fortaleza',
    servicos: [
      'Corte masculino',
      'Desenho de barba'
    ],
    bio: 'Minhas técnicas garantem unhas bonitas e bem cuidadas, sempre com foco em detalhes.',
    foto: '/img/profissionais/barbeiro-andre-pereira.webp',
    portfolio: [
      '/img/portfolio/barbeiro-andre-pereira-1.webp',
      '/img/portfolio/barbeiro-andre-pereira-2.webp',
      '/img/portfolio/barbeiro-andre-pereira-3.webp',
      '/img/portfolio/barbeiro-andre-pereira-4.webp'
    ]
  },
  {
    id: 'manicure-beatriz-costa',
    nome: 'Beatriz Costa',
    categoria: 'manicure',
    locais: [
      'domicilio',
      'estabelecimento'
    ],
    avaliacao: 4.9,
    precoMedio: 60,
    endereco: 'Rua das Rosas, 30, Rio de Janeiro',
    servicos: [
      'Unhas decoradas',
      'Spa das mãos'
    ],
    bio: 'Unhas bem feitas são meu foco. Dedico-me a oferecer o melhor para você.',
    foto: '/img/profissionais/manicure-beatriz-costa.webp',
    portfolio: [
      '/img/portfolio/manicure-beatriz-costa-1.webp',
      '/img/portfolio/manicure-beatriz-costa-2.webp',
      '/img/portfolio/manicure-beatriz-costa-3.webp',
      '/img/portfolio/manicure-beatriz-costa-4.webp'
    ]
  },
  {
    id: 'manicure-larissa-souza',
    nome: 'Larissa Souza',
    categoria: 'manicure',
    locais: [
      'domicilio'
    ],
    avaliacao: 4.8,
    precoMedio: 55,
    endereco: null,
    servicos: [
      'Cutilagem',
      'Esmaltação'
    ],
    bio: 'Cuido de suas unhas com amor e técnica. Dedicação para um resultado impecável.',
    foto: '/img/profissionais/manicure-larissa-souza.webp',
    portfolio: [
      '/img/portfolio/manicure-larissa-souza-1.webp',
      '/img/portfolio/manicure-larissa-souza-2.webp',
      '/img/portfolio/manicure-larissa-souza-3.webp',
      '/img/portfolio/manicure-larissa-souza-4.webp'
    ]
  },
  {
    id: 'manicure-patricia-almeida',
    nome: 'Patrícia Almeida',
    categoria: 'manicure',
    locais: [
      'estabelecimento'
    ],
    avaliacao: 4.7,
    precoMedio: 65,
    endereco: 'Avenida Central, 100, Belo Horizonte',
    servicos: [
      'Alongamento de unhas',
      'Esmaltação'
    ],
    bio: 'Trabalho com precisão e criatividade para deixar suas unhas perfeitas.',
    foto: '/img/profissionais/manicure-patricia-almeida.webp',
    portfolio: [
      '/img/portfolio/manicure-patricia-almeida-1.webp',
      '/img/portfolio/manicure-patricia-almeida-2.webp',
      '/img/portfolio/manicure-patricia-almeida-3.webp',
      '/img/portfolio/manicure-patricia-almeida-4.webp'
    ]
  },
  {
    id: 'manicure-marcela-pereira',
    nome: 'Marcela Pereira',
    categoria: 'manicure',
    locais: [
      'domicilio'
    ],
    avaliacao: 4.9,
    precoMedio: 70,
    endereco: null,
    servicos: [
      'Cutilagem',
      'Unhas de gel'
    ],
    bio: 'Especialista em unhas impecáveis, trago cuidado e beleza para suas mãos.',
    foto: '/img/profissionais/manicure-marcela-pereira.webp',
    portfolio: [
      '/img/portfolio/manicure-marcela-pereira-1.webp',
      '/img/portfolio/manicure-marcela-pereira-2.webp',
      '/img/portfolio/manicure-marcela-pereira-3.webp',
      '/img/portfolio/manicure-marcela-pereira-4.webp'
    ]
  },
  {
    id: 'manicure-renata-lima',
    nome: 'Renata Lima',
    categoria: 'manicure',
    locais: [
      'domicilio',
      'estabelecimento'
    ],
    avaliacao: 4.6,
    precoMedio: 60,
    endereco: 'Rua das Acácias, 45, São Paulo',
    servicos: [
      'Esmaltação',
      'Spa dos pés'
    ],
    bio: 'Minha paixão é transformar unhas com cuidado e criatividade. Seu bem-estar é minha prioridade.',
    foto: '/img/profissionais/manicure-renata-lima.webp',
    portfolio: [
      '/img/portfolio/manicure-renata-lima-1.webp',
      '/img/portfolio/manicure-renata-lima-2.webp',
      '/img/portfolio/manicure-renata-lima-3.webp',
      '/img/portfolio/manicure-renata-lima-4.webp'
    ]
  },
  {
    id: 'manicure-jessica-martins',
    nome: 'Jéssica Martins',
    categoria: 'manicure',
    locais: [
      'domicilio'
    ],
    avaliacao: 4.7,
    precoMedio: 50,
    endereco: null,
    servicos: [
      'Cutilagem',
      'Unhas postiças'
    ],
    bio: 'Unhas impecáveis, com atenção a cada detalhe. Dedicação total ao seu estilo.',
    foto: '/img/profissionais/manicure-jessica-martins.webp',
    portfolio: [
      '/img/portfolio/manicure-jessica-martins-1.webp',
      '/img/portfolio/manicure-jessica-martins-2.webp',
      '/img/portfolio/manicure-jessica-martins-3.webp',
      '/img/portfolio/manicure-jessica-martins-4.webp'
    ]
  },
  {
    id: 'manicure-alessandra-mendes',
    nome: 'Alessandra Mendes',
    categoria: 'manicure',
    locais: [
      'domicilio',
      'estabelecimento'
    ],
    avaliacao: 4.8,
    precoMedio: 75,
    endereco: 'Rua São João, 120, Curitiba',
    servicos: [
      'Unhas decoradas',
      'Cutilagem'
    ],
    bio: 'Especialista em manicure, ofereço um serviço focado no cuidado e na beleza das unhas.',
    foto: '/img/profissionais/manicure-alessandra-mendes.webp',
    portfolio: [
      '/img/portfolio/manicure-alessandra-mendes-1.webp',
      '/img/portfolio/manicure-alessandra-mendes-2.webp',
      '/img/portfolio/manicure-alessandra-mendes-3.webp',
      '/img/portfolio/manicure-alessandra-mendes-4.webp'
    ]
  },
  {
    id: 'manicure-sabrina-oliveira',
    nome: 'Sabrina Oliveira',
    categoria: 'manicure',
    locais: [
      'domicilio'
    ],
    avaliacao: 4.5,
    precoMedio: 65,
    endereco: null,
    servicos: [
      'Unhas de gel',
      'Spa dos pés'
    ],
    bio: 'Transformo suas unhas com cuidado e estilo, garantindo um acabamento perfeito.',
    foto: '/img/profissionais/manicure-sabrina-oliveira.webp',
    portfolio: [
      '/img/portfolio/manicure-sabrina-oliveira-1.webp',
      '/img/portfolio/manicure-sabrina-oliveira-2.webp',
      '/img/portfolio/manicure-sabrina-oliveira-3.webp',
      '/img/portfolio/manicure-sabrina-oliveira-4.webp'
    ]
  },
  {
    id: 'manicure-tatiane-ribeiro',
    nome: 'Tatiane Ribeiro',
    categoria: 'manicure',
    locais: [
      'estabelecimento'
    ],
    avaliacao: 4.7,
    precoMedio: 60,
    endereco: 'Avenida Paulista, 300, São Paulo',
    servicos: [
      'Cutilagem',
      'Esmaltação'
    ],
    bio: 'Minhas técnicas garantem unhas bonitas e bem cuidadas, sempre com foco em detalhes.',
    foto: '/img/profissionais/manicure-tatiane-ribeiro.webp',
    portfolio: [
      '/img/portfolio/manicure-tatiane-ribeiro-1.webp',
      '/img/portfolio/manicure-tatiane-ribeiro-2.webp',
      '/img/portfolio/manicure-tatiane-ribeiro-3.webp',
      '/img/portfolio/manicure-tatiane-ribeiro-4.webp'
    ]
  },
  {
    id: 'manicure-monica-ferreira',
    nome: 'Monica Ferreira',
    categoria: 'manicure',
    locais: [
      'domicilio',
      'estabelecimento'
    ],
    avaliacao: 4.9,
    precoMedio: 70,
    endereco: 'Rua Rio Branco, 80, Porto Alegre',
    servicos: [
      'Alongamento de unhas',
      'Esmaltação'
    ],
    bio: 'Minhas técnicas garantem unhas bonitas e bem cuidadas, sempre com foco em detalhes.',
    foto: '/img/profissionais/manicure-monica-ferreira.webp',
    portfolio: [
      '/img/portfolio/manicure-monica-ferreira-1.webp',
      '/img/portfolio/manicure-monica-ferreira-2.webp',
      '/img/portfolio/manicure-monica-ferreira-3.webp',
      '/img/portfolio/manicure-monica-ferreira-4.webp'
    ]
  },
  {
    id: 'maquiador-clara-souza',
    nome: 'Clara Souza',
    categoria: 'maquiador',
    locais: [
      'domicilio',
      'estabelecimento'
    ],
    avaliacao: 4.9,
    precoMedio: 150,
    endereco: 'Rua Sete de Setembro, 110, São Paulo',
    servicos: [
      'Maquiagem para festas',
      'Maquiagem artística'
    ],
    bio: 'Transformo beleza em arte, criando looks únicos que realçam o melhor em você.',
    foto: '/img/profissionais/maquiador-clara-souza.webp',
    portfolio: [
      '/img/portfolio/maquiador-clara-souza-1.webp',
      '/img/portfolio/maquiador-clara-souza-2.webp',
      '/img/portfolio/maquiador-clara-souza-3.webp',
      '/img/portfolio/maquiador-clara-souza-4.webp'
    ]
  },
  {
    id: 'maquiador-bruno-santos',
    nome: 'Bruno Santos',
    categoria: 'maquiador',
    locais: [
      'domicilio'
    ],
    avaliacao: 4.8,
    precoMedio: 140,
    endereco: null,
    servicos: [
      'Maquiagem social',
      'Maquiagem para noivas'
    ],
    bio: 'Cada rosto é uma tela, e meu trabalho é destacar sua beleza com perfeição.',
    foto: '/img/profissionais/maquiador-bruno-santos.webp',
    portfolio: [
      '/img/portfolio/maquiador-bruno-santos-1.webp',
      '/img/portfolio/maquiador-bruno-santos-2.webp',
      '/img/portfolio/maquiador-bruno-santos-3.webp',
      '/img/portfolio/maquiador-bruno-santos-4.webp'
    ]
  },
  {
    id: 'maquiador-julia-ferreira',
    nome: 'Júlia Ferreira',
    categoria: 'maquiador',
    locais: [
      'estabelecimento'
    ],
    avaliacao: 4.7,
    precoMedio: 130,
    endereco: 'Avenida Brasil, 500, Rio de Janeiro',
    servicos: [
      'Maquiagem profissional',
      'Maquiagem artística'
    ],
    bio: 'Maquiagem é meu dom, e cada cliente merece um look personalizado e impecável.',
    foto: '/img/profissionais/maquiador-julia-ferreira.webp',
    portfolio: [
      '/img/portfolio/maquiador-julia-ferreira-1.webp',
      '/img/portfolio/maquiador-julia-ferreira-2.webp',
      '/img/portfolio/maquiador-julia-ferreira-3.webp',
      '/img/portfolio/maquiador-julia-ferreira-4.webp'
    ]
  },
  {
    id: 'maquiador-vanessa-lima',
    nome: 'Vanessa Lima',
    categoria: 'maquiador',
    locais: [
      'domicilio'
    ],
    avaliacao: 4.6,
    precoMedio: 120,
    endereco: null,
    servicos: [
      'Maquiagem social',
      'Maquiagem para festas'
    ],
    bio: 'Minha missão é realçar a sua beleza natural com técnicas sofisticadas de maquiagem.',
    foto: '/img/profissionais/maquiador-vanessa-lima.webp',
    portfolio: [
      '/img/portfolio/maquiador-vanessa-lima-1.webp',
      '/img/portfolio/maquiador-vanessa-lima-2.webp',
      '/img/portfolio/maquiador-vanessa-lima-3.webp',
      '/img/portfolio/maquiador-vanessa-lima-4.webp'
    ]
  },
  {
    id: 'maquiador-daniela-oliveira',
    nome: 'Daniela Oliveira',
    categoria: 'maquiador',
    locais: [
      'domicilio',
      'estabelecimento'
    ],
    avaliacao: 4.8,
    precoMedio: 160,
    endereco: 'Rua das Palmeiras, 50, Porto Alegre',
    servicos: [
      'Maquiagem artística',
      'Maquiagem para noivas'
    ],
    bio: 'Maquiagem personalizada e profissional, sempre focada em destacar o que você tem de melhor.',
    foto: '/img/profissionais/maquiador-daniela-oliveira.webp',
    portfolio: [
      '/img/portfolio/maquiador-daniela-oliveira-1.webp',
      '/img/portfolio/maquiador-daniela-oliveira-2.webp',
      '/img/portfolio/maquiador-daniela-oliveira-3.webp',
      '/img/portfolio/maquiador-daniela-oliveira-4.webp'
    ]
  },
  {
    id: 'maquiador-fernanda-mendes',
    nome: 'Fernanda Mendes',
    categoria: 'maquiador',
    locais: [
      'domicilio'
    ],
    avaliacao: 4.7,
    precoMedio: 150,
    endereco: null,
    servicos: [
      'Maquiagem profissional',
      'Maquiagem para festas'
    ],
    bio: 'Minha paixão é criar looks que elevam sua confiança e destacam sua beleza única.',
    foto: '/img/profissionais/maquiador-fernanda-mendes.webp',
    portfolio: [
      '/img/portfolio/maquiador-fernanda-mendes-1.webp',
      '/img/portfolio/maquiador-fernanda-mendes-2.webp',
      '/img/portfolio/maquiador-fernanda-mendes-3.webp',
      '/img/portfolio/maquiador-fernanda-mendes-4.webp'
    ]
  },
  {
    id: 'maquiador-isabela-ribeiro',
    nome: 'Isabela Ribeiro',
    categoria: 'maquiador',
    locais: [
      'domicilio',
      'estabelecimento'
    ],
    avaliacao: 4.9,
    precoMedio: 170,
    endereco: 'Avenida Paulista, 800, São Paulo',
    servicos: [
      'Maquiagem social',
      'Maquiagem para noivas'
    ],
    bio: 'Trago técnicas avançadas de maquiagem para garantir que você se sinta incrível.',
    foto: '/img/profissionais/maquiador-isabela-ribeiro.webp',
    portfolio: [
      '/img/portfolio/maquiador-isabela-ribeiro-1.webp',
      '/img/portfolio/maquiador-isabela-ribeiro-2.webp',
      '/img/portfolio/maquiador-isabela-ribeiro-3.webp',
      '/img/portfolio/maquiador-isabela-ribeiro-4.webp'
    ]
  },
  {
    id: 'maquiador-fernanda-silva',
    nome: 'Fernanda Silva',
    categoria: 'maquiador',
    locais: [
      'domicilio'
    ],
    avaliacao: 4.6,
    precoMedio: 140,
    endereco: null,
    servicos: [
      'Maquiagem para festas',
      'Maquiagem artística'
    ],
    bio: 'Cada cliente é único, e minha maquiagem reflete isso com perfeição e cuidado.',
    foto: '/img/profissionais/maquiador-fernanda-silva.webp',
    portfolio: [
      '/img/portfolio/maquiador-fernanda-silva-1.webp',
      '/img/portfolio/maquiador-fernanda-silva-2.webp',
      '/img/portfolio/maquiador-fernanda-silva-3.webp',
      '/img/portfolio/maquiador-fernanda-silva-4.webp'
    ]
  },
  {
    id: 'maquiador-camila-lopes',
    nome: 'Camila Lopes',
    categoria: 'maquiador',
    locais: [
      'estabelecimento'
    ],
    avaliacao: 4.7,
    precoMedio: 130,
    endereco: 'Rua das Flores, 60, Curitiba',
    servicos: [
      'Maquiagem profissional',
      'Maquiagem para festas'
    ],
    bio: 'Especialista em maquiagem para ocasiões especiais, com foco em realçar sua beleza natural.',
    foto: '/img/profissionais/maquiador-camila-lopes.webp',
    portfolio: [
      '/img/portfolio/maquiador-camila-lopes-1.webp',
      '/img/portfolio/maquiador-camila-lopes-2.webp',
      '/img/portfolio/maquiador-camila-lopes-3.webp',
      '/img/portfolio/maquiador-camila-lopes-4.webp'
    ]
  },
  {
    id: 'maquiador-gabriela-lima',
    nome: 'Gabriela Lima',
    categoria: 'maquiador',
    locais: [
      'domicilio',
      'estabelecimento'
    ],
    avaliacao: 4.9,
    precoMedio: 160,
    endereco: 'Rua São João, 120, Salvador',
    servicos: [
      'Maquiagem social',
      'Maquiagem artística'
    ],
    bio: 'Dedico-me a criar maquiagens que te façam sentir confiante e radiante.',
    foto: '/img/profissionais/maquiador-gabriela-lima.webp',
    portfolio: [
      '/img/portfolio/maquiador-gabriela-lima-1.webp',
      '/img/portfolio/maquiador-gabriela-lima-2.webp',
      '/img/portfolio/maquiador-gabriela-lima-3.webp',
      '/img/portfolio/maquiador-gabriela-lima-4.webp'
    ]
  }
];
