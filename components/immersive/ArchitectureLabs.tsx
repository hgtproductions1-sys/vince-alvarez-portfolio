import { ArchitectureLabPanel, FleetOperationsConsole, KineticInterfaceLab, KineticMediaLab } from './ArchitectureLabControls';
import { SciFiSectionHeader } from './SciFiSectionHeader';

const stages = [
  { title: 'Kinetic interface systems', summary: 'Responsive pages and motion with a purpose.' },
  { title: 'Production fleet operations', summary: 'The checks and care that keep a site useful.' },
  { title: '3D, motion & AI visual lab', summary: 'Custom artwork, interactive scenes, and video.' },
];

export function ArchitectureLabs() {
  return <section id="architecture" className="immersive-act immersive-capabilities architecture-labs"
    data-immersive-act="2" aria-labelledby="architecture-heading" data-corridor-enhanced="false">
    <div className="capability-pin" data-corridor-pin>
      <div className="wrap architecture-layout">
        <div className="architecture-intro">
          <SciFiSectionHeader chapter={2} />
          <h2 id="architecture-heading">Engineered like a flagship studio. Priced for real businesses.</h2>
          <nav className="architecture-steps" aria-label="Architecture stages">
            <i className="architecture-spine" data-corridor-progress aria-hidden="true" />
            {stages.map(({ title, summary }, index) => (
              <a data-corridor-jump href={`#capability-${index}`} key={title}>
                <span className="architecture-step-number">0{index + 1}</span>
                <span><strong>{title}</strong><small>{summary}</small></span>
              </a>
            ))}
          </nav>
        </div>
        <div className="architecture-stage" data-corridor-stage>
          <ArchitectureLabPanel index={0} title={stages[0].title}><KineticInterfaceLab /></ArchitectureLabPanel>
          <ArchitectureLabPanel index={1} title={stages[1].title}><FleetOperationsConsole /></ArchitectureLabPanel>
          <ArchitectureLabPanel index={2} title={stages[2].title}><KineticMediaLab /></ArchitectureLabPanel>
        </div>
      </div>
    </div>
  </section>;
}
