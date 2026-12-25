import { EntityAlreadyExistsError } from '../../../domain';

/** 同じプロジェクトに同名のロールがある（409）。画面にそのまま出せる文言にする。 */
export class RoleNameTakenError extends EntityAlreadyExistsError {
  constructor(name: string) {
    super('Role', 'name', name);
    this.message = `ロール「${name}」はすでにあります。別の名前にしてください。`;
  }
}
