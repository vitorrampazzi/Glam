import { Avatar } from '../components/Avatar';
import { usePageTitle } from '../components/PageTitle';
import { ProfilePhoto } from '../components/ProfilePhoto';
import { TEAM_PHOTOS } from '../data/media';
import './AboutPage.css';

const TEAM = [
  { nome: 'Vitor Longaretti', funcao: 'UX Writing' },
  { nome: 'Vitor Rampazzi', funcao: 'Coding' },
  { nome: 'Gabriel Gomes', funcao: 'Web Designer' },
];

export default function AboutPage() {
  usePageTitle('Quem somos');

  return (
    <section className="container section about">
      <div className="about__text">
        <span className="eyebrow">TCC de 2024</span>
        <h1 className="section-title">Quem somos?</h1>
        <p>
          Olá, somos estudantes do terceiro ano do Técnico em TI no Colégio Nossa Senhora de Lourdes.
          Apaixonados por tecnologia, exploramos programação, redes e segurança da informação. Em uma
          sala de aula colaborativa e moderna, nos preparamos para os desafios do mundo digital,
          buscando sempre inovação e excelência.
        </p>

        <h2>Nossa missão no T.I.</h2>
        <p>
          Neste ano, desenvolvemos nosso Trabalho de Conclusão de Curso (TCC) em formato de site. Este
          projeto foi uma oportunidade para aplicarmos tudo o que aprendemos ao longo do curso,
          integrando habilidades de programação, design e gestão de projetos.
        </p>
      </div>

      <h2>E aqui está nosso grupo do nosso TCC!</h2>
      <ul className="grid grid--3 about__team">
        {TEAM.map((membro) => {
          const foto = TEAM_PHOTOS[membro.nome];
          return (
            <li key={membro.nome}>
              <article className="card card--dark about-member">
                {foto ? (
                  <ProfilePhoto src={foto} name={membro.nome} size={112} />
                ) : (
                  <Avatar name={membro.nome} size={112} />
                )}
                <h3>{membro.nome}</h3>
                <p>{membro.funcao}</p>
              </article>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
