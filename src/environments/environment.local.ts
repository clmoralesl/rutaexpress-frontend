export const environment = {
  production: false,
  configEjecucionObligatoria: false,
  mostrarCodigosDemostracion: true,
  // URL local para cuando corras los microservicios de Spring Boot en tu propia máquina
  apiUrl: 'http://localhost:8080', 

  azure: {
    tenantId: 'e4f9c581-8160-4c70-8316-b47f57cd4965',
    clientId: '853e11cd-e801-4317-96e7-bda1c6dd8d74',
    redirectUri: 'http://localhost:4200',
    scopes: ['api://a55c035c-76ef-4ddf-ab9a-545d90386f03/access_as_user']
  }
};
