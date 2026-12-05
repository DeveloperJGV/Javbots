/**
 * The connections board's guide (features/conexiones): for each piece, what it is in one line, how to turn it on
 * step by step, and what to do when it is red or yellow. Written by hand, one entry per piece; the server says which
 * step comes next (PiezaConexion.paso) and the panel highlights it. A step the office can do itself has a button.
 */

import type { ConnectionInfo, PiezaConexion } from '../../../core/src/messages.js';

/** What a step's button does: check again, open Google's login, or open the other office. */
export type AccionGuia = 'revisar' | 'conectarGoogle' | 'abrirOtra';

export interface PasoGuia {
  texto: string;
  accion?: AccionGuia;
}

export interface Guia {
  /** What it is, in one line. */
  que: string;
  pasos: PasoGuia[];
  /** What to do when it is red, and when it is yellow. */
  siRojo: string;
  siAmarillo: string;
}

/** The line of a piece nobody has checked yet (the office just started). */
export const SIN_REVISAR = 'Aún no se revisa';

export const GUIAS: Readonly<Record<string, Guia>> = {
  servidor: {
    que: 'El programa que mueve la oficina: si esta página se ve, está prendido.',
    pasos: [
      { texto: 'Abre la oficina con su acceso directo o con `pixel-agents` en una terminal.' },
      { texto: 'Deja abierta su consola (puede ir minimizada): al cerrarla se apaga.' },
    ],
    siRojo: 'Si la página dejó de responder, ciérrala, abre la oficina otra vez y recarga.',
    siAmarillo:
      'Si algo va lento, recarga la página. Si sigue igual, cierra la consola y vuelve a abrirla.',
  },
  hooks: {
    que: 'Los avisos que Claude Code le manda a la oficina para que cada personaje siga a su agente.',
    pasos: [
      {
        texto:
          'Cierra la oficina y vuelve a abrirla: al arrancar pregunta si puede poner sus hooks. Di que sí.',
      },
      {
        texto:
          'Si no pudo leer la configuración, revisa que el archivo de ajustes de Claude Code no esté roto y vuelve a revisar.',
        accion: 'revisar',
      },
    ],
    siRojo: 'Sin hooks los agentes trabajan igual, pero la oficina no se entera: haz el paso 1.',
    siAmarillo: 'La oficina no pudo leer los ajustes de Claude Code: haz el paso 2.',
  },
  arranque: {
    que: 'Si algo abre la oficina solo al prender la computadora.',
    pasos: [
      {
        texto:
          'Si la quieres abrir siempre a mano, pon `"arranque": "manual"` en los ajustes del HQ (mando.json) y queda en verde.',
        accion: 'revisar',
      },
      {
        texto:
          'Si la quieres automática, pon el acceso directo de la oficina en la carpeta de Inicio (Windows) o en los ítems de inicio de sesión (Mac).',
      },
    ],
    siRojo: 'No aplica: el arranque nunca se pone en rojo.',
    siAmarillo:
      'No arranca sola. Si así lo quieres, haz el paso 1 para dejarlo dicho; si no, haz el paso 2.',
  },
  herdr: {
    que: 'El gestor de terminales donde corren los agentes; de ahí salen los nombres de las pestañas.',
    pasos: [
      { texto: 'Abre herdr en esta máquina (la oficina lo busca en el PATH).' },
      {
        texto: 'Si estaba abierto y se puso amarillo, ciérralo y ábrelo otra vez; luego revisa.',
        accion: 'revisar',
      },
    ],
    siRojo: 'No lo encuentro: haz el paso 1.',
    siAmarillo: 'Dejó de contestar: haz el paso 2.',
  },
  google: {
    que: 'Una sola sesión de Google para todos los cuartos que usan tu calendario y tus tareas.',
    pasos: [
      {
        texto:
          'Pon las llaves de tu app de Google (cliente de escritorio) en google.json, dentro de la carpeta de la oficina. Sin llaves no hay nada que conectar.',
      },
      { texto: 'Conecta tu cuenta y acepta los permisos que pide.', accion: 'conectarGoogle' },
      {
        texto:
          'Una app en modo Prueba pide volver a conectar cada 7 días: hazlo antes de que venza.',
        accion: 'conectarGoogle',
      },
    ],
    siRojo: 'Faltan las llaves (paso 1) o falta conectar (paso 2).',
    siAmarillo: 'La sesión está por vencer: vuelve a conectar (paso 3).',
  },
  'google-permiso': {
    que: 'Un permiso que la sesión de Google le dio (o no) a la oficina.',
    pasos: [
      { texto: 'Primero la sesión de Google tiene que estar en verde.' },
      {
        texto: 'Vuelve a conectar Google y deja marcado este permiso en la pantalla de Google.',
        accion: 'conectarGoogle',
      },
    ],
    siRojo:
      'Sin este permiso, los cuartos que lo usan no pueden leer ni escribir: haz el paso que toca.',
    siAmarillo: 'Vuelve a conectar Google (paso 2).',
  },
  'otra-tailscale': {
    que: 'La red privada que une a las dos máquinas estén donde estén: con ella, cada una llega a la otra por su nombre.',
    pasos: [
      {
        texto:
          'En esta máquina: Tailscale instalado, con tu sesión iniciada y en «Connected» (su icono junto al reloj o en la barra de menú).',
        accion: 'revisar',
      },
      {
        texto:
          'La otra máquina entra con la misma cuenta. Si en Tailscale tiene otro nombre, ponlo en mando.json → ajustes.otraOficina.maquina.',
        accion: 'revisar',
      },
      {
        texto: 'La otra máquina prendida, despierta y con Tailscale en «Connected».',
        accion: 'revisar',
      },
    ],
    siRojo:
      'Lo que falta y dónde viene arriba, con los datos de la revisión: haz el paso resaltado.',
    siAmarillo: 'Tailscale tardó en contestar: vuelve a revisar en un momento.',
  },
  'otra-ssh': {
    que: 'Entrar a la otra máquina por SSH sin que pida clave: herdr y las revisiones lo usan.',
    pasos: [
      {
        texto:
          'Un alias en ~/.ssh/config que apunte al nombre de Tailscale de la otra máquina, y su nombre en mando.json → ajustes.otraOficina.ssh.',
        accion: 'revisar',
      },
      {
        texto:
          'En la otra máquina, SSH prendido: «Sesión remota» en la Mac (Ajustes → General → Compartir) o el servicio OpenSSH en Windows.',
        accion: 'revisar',
      },
      {
        texto:
          'Tu llave pública en ~/.ssh/authorized_keys de la otra máquina, para que entre sin clave y rápido.',
        accion: 'revisar',
      },
    ],
    siRojo:
      'No entra: arriba dice por qué (no contesta, pide clave, huella cambiada…). Haz el paso resaltado.',
    siAmarillo:
      'Entra, pero lento: casi siempre es que va por la IP de casa y no por Tailscale (paso 3).',
  },
  'otra-enlace': {
    que: 'herdr con las dos máquinas enlazadas: desde una ves y manejas las pestañas de la otra. Se revisa cada sentido por separado.',
    pasos: [
      {
        texto: 'La otra máquina agregada en el herdr de esta: `herdr machine add <alias ssh>`.',
        accion: 'revisar',
      },
      {
        texto:
          'Activada en las dos: `herdr machine list` muestra «enabled». Si dice «disabled», `herdr machine enable <id>` en la máquina donde salga así.',
        accion: 'revisar',
      },
      {
        texto:
          'El herdr de la otra máquina abierto desde su escritorio, con la misma versión que este.',
        accion: 'revisar',
      },
      {
        texto:
          'El servidor de herdr de esta máquina, levantado desde el escritorio y no por SSH (en Windows, una sesión de SSH no tiene credenciales: git y gh fallan).',
        accion: 'revisar',
      },
    ],
    siRojo: 'Arriba dice qué máquina y qué comando: haz el paso resaltado.',
    siAmarillo:
      'Está a medias (el herdr de allá no contesta, o sin SSH no se pudo ver el otro lado): haz el paso resaltado y vuelve a revisar.',
  },
  'otra-teclado': {
    que: 'Deskflow: un solo teclado y mouse para las dos máquinas. Una es el servidor y la otra se conecta a ella.',
    pasos: [
      { texto: 'Deskflow instalado y configurado una vez en las dos máquinas.' },
      {
        texto: 'Deskflow corriendo («Start»), de preferencia que arranque con la computadora.',
        accion: 'revisar',
      },
      {
        texto:
          'En la máquina cliente, «Dirección del servidor» con el nombre o la IP de Tailscale de la otra: la IP de casa la cambia el router.',
        accion: 'revisar',
      },
    ],
    siRojo: 'Arriba dice a qué dirección busca y qué poner en su lugar: haz el paso resaltado.',
    siAmarillo: 'Funciona hoy, pero por una IP de casa que puede cambiar: haz el paso 3.',
  },
  'otra-red': {
    que: 'Si esta máquina alcanza a la otra por la red, en la dirección y el puerto de los ajustes.',
    pasos: [
      {
        texto:
          'En los ajustes del HQ (mando.json → ajustes.otraOficina) pon su nombre, la dirección de la otra máquina y su puerto. Luego revisa.',
        accion: 'revisar',
      },
      {
        texto:
          'La oficina solo escucha dentro de su máquina, así que se le pregunta por SSH (pon "ssh" en los ajustes). Para abrir su página desde aquí haría falta un camino directo, como reenviar el puerto por SSH.',
        accion: 'revisar',
      },
    ],
    siRojo:
      'Sin dirección, haz el paso 1. Con dirección y sin respuesta, revisa la red o el túnel (paso 2).',
    siAmarillo: 'No se pudo comprobar: vuelve a revisar en un momento.',
  },
  'otra-oficina': {
    que: 'La oficina de la otra máquina, contestando en su puerto.',
    pasos: [
      { texto: 'Primero la red hasta la otra máquina tiene que estar en verde.' },
      {
        texto:
          'En la otra máquina abre su oficina. Si en ese puerto contesta otra cosa, corrige el puerto en los ajustes.',
        accion: 'revisar',
      },
    ],
    siRojo: 'No contesta: ábrela allá (paso 2).',
    siAmarillo: 'Contesta a medias: recárgala allá y vuelve a revisar.',
  },
  'otra-herdr': {
    que: 'El herdr de la otra máquina, como lo cuenta su oficina.',
    pasos: [
      {
        texto: 'Primero la otra oficina tiene que contestar. Luego abre herdr allá.',
        accion: 'abrirOtra',
      },
      {
        texto:
          'Si la otra oficina no lo dice, es de una versión anterior: actualízala allá y vuelve a revisar.',
        accion: 'revisar',
      },
    ],
    siRojo: 'Allá no está abierto, o la otra oficina no contesta: haz el paso 1.',
    siAmarillo: 'No se puede saber desde aquí: haz el paso 2.',
  },
  // The agenda's Tasks (features/agenda): its room is the HQ's lower one, under the bridge
  'google-tasks': {
    que: 'Las tareas de todas tus listas de Google, para la Agenda y su plan del día.',
    pasos: [
      {
        texto: 'Pon en verde la sesión de Google y su permiso de tareas.',
        accion: 'conectarGoogle',
      },
      {
        texto:
          'Ve al piso HQ, al cuarto de abajo del Puente (la Agenda), y da clic en su consola: la lee de nuevo al abrirse.',
        accion: 'revisar',
      },
    ],
    siRojo: 'Falta Google o su permiso de tareas: haz el paso 1.',
    siAmarillo:
      'Google falló al leerlas: abre la Agenda en el HQ (paso 2); si sigue, vuelve a conectar Google.',
  },
  // The video studio of the ground floor (features/estudio): a local folder, read only
  estudio: {
    que: 'La carpeta del proyecto de videos que lee el estudio de la planta baja (solo la lee, nunca escribe).',
    pasos: [
      {
        texto:
          'Abre ~/.pixel-agents/estudio.json y pon en "ajustes" la ruta del proyecto en "carpeta" (y, si quieres, la de tus grabaciones en "grabaciones").',
      },
      {
        texto:
          'Ve a la planta baja, al estudio, y da clic en la pantalla de edición o en el rótulo: lee la carpeta de nuevo al abrirse.',
        accion: 'revisar',
      },
    ],
    siRojo: 'Falta poner la carpeta o ya no está en esa ruta: haz el paso 1.',
    siAmarillo: 'Todavía no se lee: abre el estudio (paso 2).',
  },
  'mando-lista': {
    que: 'Los pendientes del HQ, guardados en tu lista de Google Tasks.',
    pasos: [
      {
        texto: 'Pon en verde la sesión de Google y su permiso de tareas.',
        accion: 'conectarGoogle',
      },
      { texto: 'Abre la pestaña Lista: la lee de nuevo cada vez.', accion: 'revisar' },
    ],
    siRojo: 'Falta Google o su permiso de tareas: haz el paso 1.',
    siAmarillo: 'Todavía no la lee o Google falló: haz el paso 2.',
  },
};

/** A room's piece without its own guide: built from what its feature says (its purpose and how it signs in). */
export function guiaDeCuarto(purpose: string | undefined, auth: string | undefined): Guia {
  return {
    que: purpose ? `${purpose}.` : 'Algo que necesita uno de los cuartos.',
    pasos: [
      {
        texto: auth
          ? `Abre su cuarto y conéctalo. Entra con: ${auth}.`
          : 'Abre su cuarto y conéctalo desde su panel.',
      },
      {
        texto:
          'Si estaba bien y se puso amarillo, vuelve a revisar; si sigue, vuelve a conectarlo en su cuarto.',
        accion: 'revisar',
      },
    ],
    siRojo: 'Falta la llave o conectar la cuenta: haz el paso 1.',
    siAmarillo: 'Falló o está por vencer: haz el paso 2.',
  };
}

/** A piece's guide: its own, the shared one it names, or one made from its room's report. */
export function guiaDe(p: PiezaConexion, connections: readonly ConnectionInfo[] | undefined): Guia {
  const propia = GUIAS[p.guia ?? p.id];
  if (propia) return propia;
  const c = connections?.find((x) => x.id === p.id);
  return guiaDeCuarto(c?.purpose, c?.auth);
}
