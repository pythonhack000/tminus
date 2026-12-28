import { Component, createRef } from 'react';
import { roll } from './turn.js';

/** Сменилось at, и слова в рамке едут барабаном. Класс, потому что старое надо снять до того, как React его уберёт, а хука на этот миг нет. */
export class Roll extends Component {
  box = createRef();

  getSnapshotBeforeUpdate(was) { return was.at === this.props.at ? null : roll(this.box.current); }

  componentDidUpdate(_was, _state, landed) { landed?.(); }

  render() {
    const { at, as: Tag = 'div', className = '', children } = this.props;
    return <Tag ref={this.box} className={`roll ${className}`}><Tag key={at}>{children}</Tag></Tag>;
  }
}
