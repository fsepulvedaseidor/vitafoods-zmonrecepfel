sap.ui.define([
    "sap/m/MessageToast",
    "sap/m/MessageBox",
    "sap/ui/core/Fragment",
    "sap/m/library",
    "sap/ui/export/Spreadsheet",
    "sap/ui/export/library",
    "sap/m/PDFViewer",
    'sap/m/library',
], function(MessageToast,MessageBox,Fragment,library, Spreadsheet, expLibrary, PDFViewer, mobileLibrary) {
    'use strict';

    var URLHelper = mobileLibrary.URLHelper;


    return {


        onInit:  function()
        {
            this.estadoRechazo = "";
            this.estadoContabilizado = "";
            this.getOwnerComponent().getRouter().attachRoutePatternMatched(this._onRouteMatched, this);
            // this.getView().getModel().refreshMetadata();
        },

        _onRouteMatched: function (oEvent) {
            let oArgs = oEvent.getParameter("arguments");
            this.estadoRechazo = "";
            this.estadoContabilizado = "";

            if(oArgs.keys1 != undefined){
                let sIdDTE = oArgs.keys1.replaceAll("'", "");
            
                this.fnActualizarReglasIngreso(sIdDTE);
             //   this.fnCargarValidaciones(sIdDTE);
            }
        },

        _desplegarValidaciones: function(checks, validaciones)
        {

            for(let ele in validaciones.results)
            {
                let objVal = validaciones.results[ele];
                var sNum = checks.charAt(objVal.PosicString);

                if(sNum === '1')
                {
                    validaciones.results[ele].estadoDesc = "Cumple";
                    validaciones.results[ele].icon = "sap-icon://accept";
                    validaciones.results[ele].estado = true;
                    validaciones.results[ele].color =  "#198754";

                }else if(sNum === '0')
                {
                    validaciones.results[ele].estadoDesc = "No Cumple";
                    validaciones.results[ele].estado = false;
                    validaciones.results[ele].icon = "sap-icon://decline";
                    validaciones.results[ele].color =  "#dc3545";
                }
            }
  
            var oModelo = new sap.ui.model.json.JSONModel(validaciones);
            this.getView().setModel(oModelo, "modeloValidaciones");

            this.getView().getModel("modeloValidaciones").refresh();
        },

        fnRecepMultiple: function()
        {

            
           const result = this.getView().getModel("modeloData").getData().to_Parametrizaciones.results.filter((obj) => obj.Parametro === "SELREC" && obj.activo);

           if(result.length == 0)
           {
                MessageBox.error("Funcionalidad no activa, favor contactar al administrador");
                return;
           }

            sap.ui.core.BusyIndicator.show(0);
            
            if(this.getView().getModel("modeloData").getData().RecepMultiple == ""){

                MessageBox.error("El documento no corresponde a una recepción multiple");
                sap.ui.core.BusyIndicator.hide();
                return;
            }

            let aOC = [];
            let aID = [];
            let bProcesar = false;
            
            for(let ele in this.getView().getModel("modeloData").getData().to_Referencias.results)
            {
                let oItem = this.getView().getModel("modeloData").getData().to_Referencias.results[ele];
                if(oItem.CodTipoDocRef === "801"){
                    aOC.push(oItem.Folio);
                    aID.push(oItem.IdDTE);
                    bProcesar = true;
                }
            }

            if(bProcesar){
                //llamar a aservicio
                this.fbSrvObtenerEM(aOC, aID);                
            }
          
            

        },


        fnMostrarPopEM: function(){



            var oView = this.getView();
                if (!this.oDialogEMCia) {
                    this.oDialogEMCia = Fragment.load({
                        id: this.getView().getId(),
                        name: "cl.seidor.vitafoods.fe.zmonrecepfel.ext.fragment.extEntradaMcia",
                        controller: this
                    }).then(function(oDialog){
                        oView.addDependent(oDialog);
                    return oDialog;
                    });
                }

                this.oDialogEMCia.then(function (oDialog) {

                    let oModel = this.getView().getModel("modelEMFactura").getData();

                    var oJsonData = new sap.ui.model.json.JSONModel();
                    var oDatos = [];
                    oDatos.results = oModel.results;
                    oDatos.total = 0;
                    oDatos.moneda = this.getView().getModel("modeloData").getData().Moneda;

                    oJsonData.setData(oDatos);
                    oDialog.setModel(oJsonData, "modelEMFactura");

                    sap.ui.core.BusyIndicator.hide();
                            
                    oDialog.open();
                }.bind(this));
        },


        fnCerrarDialogEM: function()
        {
            this.oDialogEMCia.then(function (oDialog) {
				oDialog.close(); 
				oDialog.destroy();				
            }.bind(this));

            
            this.oDialogEMCia = null;
        },


 

  
        fnSelecRowEM: function(oEvent)
        {
            
            let aIndices = oEvent.getSource().getSelectedIndices();
            let iTotal = 0;

            for(let i in aIndices)
            {
                let oItem = oEvent.getSource().getContextByIndex(aIndices[i]).getObject();
                let iTotalRow = parseInt(oItem.Total, 10);
                iTotal = iTotal + iTotalRow;
            }

            
            this.oDialogEMCia.then(function (oDialog) {

                oDialog.getModel("modelEMFactura").getData().total = iTotal;
                oDialog.getModel("modelEMFactura").refresh();

            }.bind(this));

        },

        fnGuardarEm: function(oEvent)
        {

            let aIndices = this.getView().byId("tableEntMer").getSelectedIndices();
            let iTotal = 0;

            for(let i in aIndices)
            {
                let oItem = this.getView().byId("tableEntMer").getContextByIndex(aIndices[i]).getObject();
                let iTotalRow = parseInt(oItem.Total, 10);
                iTotal = iTotal + iTotalRow;


                this.getView().getModel("modeloData");


                const result = this.getView().getModel("modeloData").getData().to_EntradaMercancia.results.filter((obj) => obj.DoctoMaterial ===  oItem.DoctoMaterial);

                if(result.length > 0){
                    MessageBox.error("La entrada de mercancia "+oItem.DoctoMaterial + " ya esta asociada al documento");
                    return;
                }

               

                
                let oEntry = {};
                oEntry.FolioRef = oItem.DoctoMaterial;
                oEntry.TipoDocRef = "EM";
                oEntry.IdDTE = this.getView().getModel("modeloData").getData().IdDTE;
                oEntry.NroLinRef = "";
                oEntry.Retorno = "";
                oEntry.UpdFlag = "I";
                
                this.fnActualizarReferencia(oEntry);


            }
            this.fnCerrarDialogEM();
  

        },




        fnNumCuentaImpto: function(pSociedad, pImpto, pItem)
        {
            var that = this;
            var oModel = this.getOwnerComponent().getModel("sapServiceTaxAccount");

            var sPath = oModel.createKey("/TaxAccountSet", {
                Sociedad: pSociedad,
                IndImpuestos: pImpto
            });

            sap.ui.core.BusyIndicator.show(0);
      
 
            oModel.read(sPath, {
                success: function (oRet, oResponse) {
                    var datos = oResponse.data;

                    // COMENTADO POR FERNANDO SEPÚLVEDA: 25.03.2025 SEGÚN REQUERIMIENTO DE RONIBERG
                    // pItem.getParent().getBindingContext("contab").getObject().CuentaMayor = datos.Cuenta;
                    // pItem.getParent().getBindingContext("contab").getModel().refresh();
                    // FIN COMENTARIO
                    sap.ui.core.BusyIndicator.hide();
              
                },
                error: function (oError) {
                    sap.ui.core.BusyIndicator.hide();
                }
            });
        },

        fnSelectIndImp: function(oEvent)
        {

            let oselectInd = oEvent.getParameter("selectedItem");

            let oPos = oselectInd.getParent().getBindingContext("contab").getObject()
            let sSociedad = oselectInd.getParent().getBindingContext().getObject().Sociedad;
            this.fnNumCuentaImpto(sSociedad, oselectInd.getKey(), oselectInd);
        },

        fnActualizarReglasIngreso: function(sIdDTE){

            var that = this;
            var oModel = this.getOwnerComponent().getModel();

            var sPath = oModel.createKey("/Cabecera", {
                IdDTE: sIdDTE
            });
 
            oModel.read(sPath, {
                success: function (oRet, oResponse) {
                    var datos = oResponse.data;
                                
                    if(datos.StatusContab !== "03") {
                       
                        var oModel2 = that.getOwnerComponent().getModel("sapServiceCheckDTE");
                        var sPath2 = oModel2.createKey("/CheckDTESet", {
                            Sociedad: datos.Sociedad,
                            IdDTE : datos.IdDTE
                        });
                        oModel2.read(sPath2, {
                            success: function (oRet, oResponse) {
                                that.fnCargarValidaciones(sIdDTE);
                            },
                            error: function (oError) {
                                that.fnCargarValidaciones(sIdDTE);
                            }
                        });

                    }else{
                        that.fnCargarValidaciones(sIdDTE);
                    }	
                    
             
              
                },
                error: function (oError) {

                }
            });

        },

        fnCargarValidaciones: function(IdDTE)
        {
           
            var that = this;
            var oModel = this.getOwnerComponent().getModel();

            var sPath = oModel.createKey("/Cabecera", {
                IdDTE: IdDTE
            });

            let sParameters = {
                "$expand": "to_Validaciones,to_Detalle,to_Referencias,to_Parametrizaciones,to_EntradaMercancia"
            };
 
            oModel.read(sPath, {
                urlParameters: sParameters,
                success: function (oRet, oResponse) {
                    var datos = oResponse.data;

                    let checks = datos.Checks.trim();
                    //  that._desplegarValidaciones(checks, datos.to_Validaciones);
                    var oModelo = new sap.ui.model.json.JSONModel(datos.to_Validaciones);
                    that.getView().setModel(oModelo, "modeloDataValidaciones");

                                
                    if(datos.StatusContab !== "03") {
                       
                        var oModel2 = that.getOwnerComponent().getModel("sapServiceCheckDTE");
                        var sPath2 = oModel2.createKey("/CheckDTESet", {
                            Sociedad: datos.Sociedad,
                            IdDTE : datos.IdDTE
                        });
                        oModel2.read(sPath2, {
                            success: function (oRet, oResponse) {
                                var datos2 = oResponse.data;
                                that._desplegarValidaciones(datos2.Checks, that.getView().getModel("modeloDataValidaciones").getData());
                                sap.ui.core.BusyIndicator.hide();
								
								that.getOwnerComponent().getModel().refresh();
								
                            },
                            error: function (oError) {
                                sap.ui.core.BusyIndicator.hide();
                            }
                        });

                    }

                    var oModelo2 = new sap.ui.model.json.JSONModel(datos);
                    that.getView().setModel(oModelo2, "modeloData");
                    that.getView().getModel("modeloData").refresh();
					
					
              
                },
                error: function (oError) {

                }
            });


        },


        fnActualizarReglas: function(pSociedad, pIddte){

            var oModel2 = this.getOwnerComponent().getModel("sapServiceCheckDTE");
            var sPath2 = oModel2.createKey("/CheckDTESet", {
                Sociedad: pSociedad,
                IdDTE : pIddte
            });
            var that = this;

            oModel2.read(sPath2, {
                success: function (oRet, oResponse) {
                    that.getOwnerComponent().getModel().refresh();

                    that.fnCargarValidaciones(that.getView().getModel("modeloData").getData().IdDTE);
                    
                },
                error: function (oError) {
                    sap.ui.core.BusyIndicator.hide();
                }
            });

        },

        fnVerPdf: function(oEvent)
        {
            // sap.ui.core.BusyIndicator.show();

            let oReg = oEvent.getSource().getBindingContext().getObject();
            let sUrl = oReg.urlPDF;
           // sUrl = "DTE_1313_70212600-2_33.pdf";

           if(sUrl != undefined && sUrl != "" ){
                URLHelper.redirect(sUrl, true);
           }else{
                sap.ui.core.BusyIndicator.hide();
                MessageBox.information("El documento no tiene asociado un archivo");


           }


           /*
            //Nuevo modelo para posts
            var postDataModel = this.getOwnerComponent().getModel("sapServiceApiExt");
            var sPath = postDataModel.createKey("/getPdfSet", {
                RutContribuyente: oReg.RutReceptor,
                RutEmisor: oReg.RutEmisor,
                TipoDTE: oReg.TipoDte,
                FolioDTE: oReg.Folio
            });
         
            postDataModel.read(sPath, {
                success: function (oRet, oResponse) {
                    var datos = oResponse.data;
            
                    if(datos.Url != ""){
                        URLHelper.redirect(datos.Url, true);

                    }
    
                    sap.ui.core.BusyIndicator.hide();
                },
                error: function (oError) {
    
                    MessageBox.error("Ha ocurrido un error con el servicio: \n"+ oError.responseText);
                    sap.ui.core.BusyIndicator.hide();
                }
            });
     
            */

            
        },

        fnVerPdfBase64: function(oEvent)
        {
            let oReg = oEvent.getSource().getBindingContext().getObject();
            let sUrl = oReg.urlPDF;
           // sUrl = "DTE_1313_70212600-2_33.pdf";
            var oController = this;

            //Nuevo modelo para posts
            var postDataModel = this.getOwnerComponent().getModel("sapServiceApiExt");
            var sPath = postDataModel.createKey("/getPdfSet", {
                Url: sUrl
            });
            sPath = sPath + "/$value";
            var opdfViewer = new PDFViewer();
            this.getView().addDependent(opdfViewer);
            var sServiceURL = postDataModel.sServiceUrl;
            var sSource = sServiceURL + sPath;
            opdfViewer.setSource(sSource);
            opdfViewer.setTitle("Documento "+sUrl);
            opdfViewer.open();


            
        },


        fnAprobar: function(oEvent) {
       

            let that = this;


            let obj = oEvent.getSource().getBindingContext().getObject();
            let dFechaHoy = new Date();
            let dif = (dFechaHoy - obj.FechaEmision) / (1000*60*60*24);
            let sFecha = dif.toFixed();

            if(sFecha > 8)
            {
                MessageBox.error("No es posible Aprobar el documento ya que exceden los dias desde la fecha de emision");
                return;
            }

            MessageBox.confirm("¿Está seguro que desea aprobar este documento", {
                actions: [MessageBox.Action.YES, MessageBox.Action.NO],
                emphasizedAction: MessageBox.Action.YES,
                onClose: function (sAction) {
                    if (sAction == "YES"){

                        //let oRut = obj.RutEmisor.split("-");
                      //  that.rechazarDocumento(oRut[0], oRut[1], obj.TipoDte, obj.Folio, "ACD", obj.IdDTE);

                        that.rechazarDocumento(obj.IdDTE, "", "NAR", obj.Folio, obj.FechaEmision, obj.RutEmisor, obj.RutReceptor, obj.MontoTotal, "0", "Aceptación al Contenido del Documento", "", obj.TipoDte  );


//                        rechazarDocumento: function(pIdDteSAP, pMotivoMail, pTipoNotif, pFolio, pFechaEmis, pRutEmisor, pRutReceptor, pMontoTotal, pEstadoDTE, pEstadoDTEGlosa, pCodRechazo  ) {


                    }
                    
                }
            });
            
        },

        fnSrvContabMiro:  function(pTipoDte, pIdDteSap, pFechaContab, pIndImpto, pProveedor)
        {

            var oModel = this.getOwnerComponent().getModel("sapServiceContab");
            let entry = {};
            entry.TipoDte = pTipoDte;
            entry.IdDteSap = pIdDteSap;
            entry.FechaContab = pFechaContab;
            entry.IndImpto = pIndImpto;
            entry.Proveedor = pProveedor;

            var that = this;
            sap.ui.core.BusyIndicator.show(0);
            
            oModel.create("/DatosContabSet", entry, {
                method: "POST",
                success:  function (oReq, oRes) {
                    sap.ui.core.BusyIndicator.hide();

                    if(oRes.data.Factura !== "") {
                        MessageBox.success("Documento contabilizado: "+oRes.data.Factura);      
                        that.estadoContabilizado = "X";                
                    }
                    else{
                        MessageBox.error("Documento No Contabilizado, favor revisar log");
                    }

                    console.log(oRes.data)
                    
                    that.getOwnerComponent().getModel().refresh();
                    
                },
                error: function (oError) {
                    sap.ui.core.BusyIndicator.hide();
                    MessageBox.error("Error srv DatosContabSet"+ oError);
                }
            });

        },

        fnSrvContabFB60:  function(pDatosContab, pIddte, pProveedor)
        {

            var that = this;
            var oModel = this.getOwnerComponent().getModel("sapServiceContabFB60");
            let entry = {};
            entry.Iddte = pIddte;
            entry.TextoCab = pDatosContab.TextoCabecera;
            entry.Sociedad = pDatosContab.Sociedad;
            entry.FechaDoc = pDatosContab.FechaDocumento;
            entry.FechaContab = pDatosContab.FechaContab;
            entry.Referencia = pDatosContab.Referencia;
            entry.TipoDoc = pDatosContab.TipoDoc;
            entry.ViaPago = pDatosContab.ViaPago;
            entry.Proveedor = pDatosContab.CodProveedor;
            entry.Importe = pDatosContab.Importe.toString();

          //  if(pDatosContab.calc_impto){
            //    entry.Calcimpto = "X"; 
            //}else{
            //    entry.Calcimpto = ""; 
           // }
           entry.Calcimpto = pDatosContab.calc_impto;
           

            entry.Moneda = pDatosContab.Moneda; 


            let aItemSet = [];

            for(let ele in pDatosContab.Asientos){
                let oItemSet = {};
                let oAsi = pDatosContab.Asientos[ele];

                oItemSet.Iddte = pIddte;
                oItemSet.CuentaMayor = oAsi.CuentaMayor;
                oItemSet.IndDebeHaber = oAsi.IndDH;
                oItemSet.Importe = oAsi.Importe.toString();
                oItemSet.IndicadorImp = oAsi.IndImp;
                oItemSet.CentroCosto = oAsi.CentroCosto;
                oItemSet.Moneda = oAsi.Moneda;
                oItemSet.Orden = oAsi.OrderId;
                oItemSet.Asignacion = oAsi.Asignacion;
                

                aItemSet.push(oItemSet);

            }
            

            entry.ItemSet = aItemSet;
            //entry.ResultSet = [];
            let resultSetNuevo = [];
            let objetoResultSet = {};
            objetoResultSet.Iddte = '';
            objetoResultSet.Tipo = '';
            objetoResultSet.Respuesta = '';

            resultSetNuevo.push(objetoResultSet);
            entry.ResultSet = resultSetNuevo;

            sap.ui.core.BusyIndicator.show(0);
            

            oModel.create("/HeaderSet", entry, {
                method: "POST",
                success:  function (oReq, oRes) {
                    sap.ui.core.BusyIndicator.hide();

                    // if(oRes.data.Return.length > 0) {
                    if(oRes.data.ResultSet.results.length > 0) {
                        
                        // if(oRes.data.Return[0].Tipo === "S"){
                        if(oRes.data.ResultSet.results[0].Tipo === "S"){
                            MessageBox.success("Documento contabilizado: "+ oRes.data.ResultSet.results[0].Respuesta);
                            that.estadoContabilizado = "X";
                        }else{
                            MessageBox.error(oRes.data.Return[0].Respuesta);
                        }
                    }
                    else{
                        MessageBox.information("Documento se ha procesado correctamente, favor revisar log para ver el resultado");
                    }

                    that.getOwnerComponent().getModel().refresh();

                    that.fnCerrarDialogContab();
                    
                },
                error: function (oError) {
                    
                    sap.ui.core.BusyIndicator.hide();
                    MessageBox.error("Error srv DatosContabSet"+ oError);
                }
            });

        },

        fnActualizarReferencia:  function(oRef)
        {

            var oModel = this.getOwnerComponent().getModel("sapServiceUpdateRef");
            let oEntry = {};
            oEntry.FolioRef = oRef.FolioRef;
            oEntry.TipoDocRef = oRef.TipoDocRef;
            oEntry.IdDTE = oRef.IdDTE;
            oEntry.NroLinRef = oRef.NroLinRef;
            oEntry.UpdFlag = oRef.UpdFlag;
            oEntry.Retorno = oRef.Retorno;

        
            sap.ui.core.BusyIndicator.show(0);

            let that = this;

            oModel.create("/ReferenciaDTESet", oEntry, {
                method: "POST",
                groupId : oEntry.FolioRef,
                success:  function (oReq, oRes) {

                   // that.getOwnerComponent().getModel().refresh();

                    //obtener referencias
                    if(oEntry.TipoDocRef == "EM"){
                        that.fnActualizarReglas(that.getView().getModel("modeloData").getData().Sociedad, that.getView().getModel("modeloData").getData().IdDTE);
                    }else{

                        //
                      //  that.fnCargarValidaciones(that.getView().getModel("modeloData").getData().IdDTE);
                        that.fnActualizarReglasIngreso(that.getView().getModel("modeloData").getData().IdDTE)
                    }
               
                  
            

                    sap.ui.core.BusyIndicator.hide();
                },
                error: function (oError) {
                    sap.ui.core.BusyIndicator.hide();
                }
            });

        },

        fnTestRechazo:  function(oRef)
        {

            var oModel = this.getOwnerComponent().getModel("sapServiceUpdateRef");
            let oEntry = {};
            oEntry.FolioRef = oRef.FolioRef;
            oEntry.TipoDocRef = oRef.TipoDocRef;
            oEntry.IdDTE = oRef.IdDTE;
            oEntry.NroLinRef = oRef.NroLinRef;
            oEntry.UpdFlag = oRef.UpdFlag;
            oEntry.Retorno = oRef.Retorno;


            oModel.create("/ReferenciaDTESet", oEntry, {
                method: "POST",
                success:  function (oReq, oRes) {
                    
                },
                error: function (oError) {
                    
                }
            });

        },

        	//SVL
	getXHRObject: function(sUrl, sMethod) {
		//	var oGlobal = this._oGlobal;
		return {
			url: sUrl,
			type: sMethod,
			crossDomain: true,
			async: true,
            dataType: 'json'

		};
	},

    rechazarDocumento: function(pIdDteSAP, pMotivoMail, pTipoNotif, pFolio, pFechaEmis, pRutEmisor, pRutReceptor, pMontoTotal, pEstadoDTE, pEstadoDTEGlosa, pCodRechazo, pTipoDTE  ) {

        sap.ui.core.BusyIndicator.show(0);

        var that = this;
        var oModel = this.getOwnerComponent().getModel("sapServiceApiExt");
        var sPath = "/sendApReDocSetSet";

        let oEntry = {};
        oEntry.IdDteSAP = pIdDteSAP;
        oEntry.MotivoMail = pMotivoMail;
        oEntry.TipoNotif = pTipoNotif;
        oEntry.TipoDTE = pTipoDTE;
        oEntry.Folio = pFolio;
        oEntry.FechaEmis = pFechaEmis;
        oEntry.RutEmisor = pRutEmisor;
        oEntry.RutReceptor = pRutReceptor;
        oEntry.MontoTotal = pMontoTotal;
        oEntry.EstadoDTE = pEstadoDTE;
        oEntry.EstadoDTEGlosa = pEstadoDTEGlosa;
        oEntry.CodRechazo = pCodRechazo;



 
        oModel.create(sPath, oEntry, {
            method: "POST",

            success: function (oRet, oResponse) {
                var datos = oResponse.data;
        
                if(datos.CodRespuestaSII == "0"){
                    MessageBox.success("Codigo SII: "+ datos.CodRespuestaSII +"\n" + "Respuesta SII: "+ datos.DesRespuestaSII);
                }else{
                    MessageBox.information("Codigo SII: "+ datos.CodRespuestaSII +"\n" + "Respuesta SII: "+ datos.DesRespuestaSII);
                }

                that.estadoRechazo = "X";
                sap.ui.core.BusyIndicator.hide();
            },
            error: function (oError) {

                MessageBox.error("Ha ocurrido un error con el servicio: \n"+ oError.responseText);
                sap.ui.core.BusyIndicator.hide();
            }
        });


        
/*
            var sendInfo = {};
            sendInfo.rut = pRut;
            sendInfo.dv = pDv;
            sendInfo.tipoDoc = pTipoDoc;
            sendInfo.folio = pFolio;
            sendInfo.accionDoc = pAccion;

            var appModulePAth =  jQuery.sap.getModulePath("cl/seidor/dartel/fiorielement/zmonrecepfel");
            var urlPath = appModulePAth + "/api/RechazoFactura";

            
            $.ajax({
                method: "POST",
                url: urlPath,
                contentType: "application/json; charset=utf-8",
                data: JSON.stringify(sendInfo),
                success: function (oRet) {
                    console.log(oRet);
                    sap.ui.core.BusyIndicator.hide();
                    MessageBox.success(pMensaje);
                    

                },
                error: function (error) {
                    sap.ui.core.BusyIndicator.hide();
                    console.log(error);
                    MessageBox.success("Ha ocurrido un error");
                }
              });



              $.ajax({
                method: "POST",
                headers : {"x-CSRF-Token" : "Fetch"},
                url: "https://apirechazofacturadev.dartel.cl/api/RechazoFactura",
                contentType: "application/json; charset=utf-8",
                data: JSON.stringify(sendInfo),
                success: function (oRet) {
                    console.log("test srv");
                    console.log(oRet);
                    sap.ui.core.BusyIndicator.hide();
                  //  MessageBox.success(pMensaje);
                    

                },
                error: function (error) {
                    sap.ui.core.BusyIndicator.hide();
                    console.log("test srv");
                  //  MessageBox.success("Ha ocurrido un error");
                }
              });


*/

/*

              var urlPath3 = appModulePAth + "/API/v2/obtenerAlumnos";
              $.ajax({
                url: urlPath3,
                type: 'GET',
                cache: false,
                async: true,
                timeout: 5000000,
                success: function (oRet) {
                },
                error: function (error) {
                }
            });

                var urlPath4 = appModulePAth + "/API/v2/obtenerAlumnos";
     
                  $.ajax({
                    url: urlPath4,
                    type: 'GET',
                    cache: false,
                    async: true,
                    timeout: 5000000,
                    success: function (oRet) {

                    },
                    error: function (error) {
                    }
                });

*/
/*

            var that = this;
    
            //	var bDialog = new sap.m.BusyDialog();
            //	bDialog.setTitle("Espere por favor");
            //	bDialog.setText("... procesando pago TBK");
            //	bDialog.open();
    
            setTimeout(function() {
    
                var oXHR = that.getXHRObject("https://apirechazofacturadev.dartel.cl/api/RechazoFactura", "POST");
                oXHR.data = '{ "rut": "96567170", "dv": "6","tipoDoc": "34","folio": "1929","accionDoc": ""}';
               // oXHR.setRequestProperty("Content-Type", "application/json; charset=utf8");

                
                oXHR.success = function(oSuccess) {
           
    
                    console.log(oSuccess);
    
    
                };
    
                oXHR.error = function(oError) {
                    console.log(oError);
                    sap.m.MessageBox.error("Error de conexión : " + oError.readyState);
                };
    
                $.ajax(oXHR);
    
                //	bDialog.close();
            }, 50);

            */
        },
        
        
        fnSrvViaPago: function()
        {

            sap.ui.core.BusyIndicator.show(0);
            var that = this;
            var oModel = this.getOwnerComponent().getModel("sapServiceViaPago");
            let sPath = "/ViaPago";
            oModel.read(sPath, {
                success: function (oRet, oResponse) {
                    var datos = oResponse.data;
                    var oJsonData = new sap.ui.model.json.JSONModel();
                    oJsonData.setData(datos);
                    that.getView().setModel(oJsonData, "modeloViaPago");
                    sap.ui.core.BusyIndicator.hide();
                },
                error: function (oError) {
                    sap.ui.core.BusyIndicator.hide();
                }
            });
        },

        fnSrvMotRechazo: function()
        {

            sap.ui.core.BusyIndicator.show(0);
            var that = this;
            var oModel = this.getOwnerComponent().getModel("sapServiceMotRechazo");
            let sPath = "/MotivoRechazo";

            oModel.read(sPath, {
                sorters: [					
                    new sap.ui.model.Sorter("codigo", false)
                  ],
                success: function (oRet, oResponse) {
                    var datos = oResponse.data;
                    var oJsonData = new sap.ui.model.json.JSONModel();
                    oJsonData.setData(datos);
                    sap.ui.getCore().setModel(oJsonData, "modeloMotivoRechazo");
                    
                    sap.ui.core.BusyIndicator.hide();
                },
                error: function (oError) {
                    sap.ui.core.BusyIndicator.hide();
                }
            });
        },

        fnSrvMotEmail: function()
        {

            sap.ui.core.BusyIndicator.show(0);
            var that = this;

            let oModel = this.getOwnerComponent().getModel("srvMotivoMail");
            let sPath = "/MotivoMail";

            oModel.read(sPath, {
                sorters: [					
                    new sap.ui.model.Sorter("CodigoMotivo", false)
                  ],
                success: function (oRet, oResponse) {
                    var datos = oResponse.data;
                    var oJsonData = new sap.ui.model.json.JSONModel();
                    oJsonData.setData(datos);
                    sap.ui.getCore().setModel(oJsonData, "modeloMotivoMail");
                    
                    sap.ui.core.BusyIndicator.hide();
                },
                error: function (oError) {
                    sap.ui.core.BusyIndicator.hide();
                }
            });
        },

        
        fnSrvIndImp: function()
        {

            sap.ui.core.BusyIndicator.show(0);
            var that = this;
            var oModel = this.getOwnerComponent().getModel("sapServiceIndImp");
            let sPath = "/IndImpto";

            
      
            oModel.read(sPath, {
                success: function (oRet, oResponse) {
                    var datos = oResponse.data;
                    var oJsonData = new sap.ui.model.json.JSONModel();
                    oJsonData.setData(datos);
                    oJsonData.setSizeLimit(10000);
                    that.getView().setModel(oJsonData, "modeloIndImp");


                    var oJsonData2 = new sap.ui.model.json.JSONModel();
                    oJsonData2.setData(datos);
                    sap.ui.getCore().setModel(oJsonData2, "modeloIndImp2");



                    sap.ui.core.BusyIndicator.hide();
                },
                error: function (oError) {
                    sap.ui.core.BusyIndicator.hide();
                }
            });
        },
        fnSrvCtaMayor: function(pSociedad)
        {

            sap.ui.core.BusyIndicator.show(0);
            var that = this;
            var oModel = this.getOwnerComponent().getModel("sapServiceCtaMayor");
            let sPath = "/CuentaMayor";

            var vNifFilter = new sap.ui.model.Filter("Sociedad", sap.ui.model.FilterOperator.EQ, pSociedad);
            
      
            oModel.read(sPath, {
                filters: [vNifFilter],
                success: function (oRet, oResponse) {
                    var datos = oResponse.data;
                    var oJsonData = new sap.ui.model.json.JSONModel();
                    oJsonData.setData(datos);
                    oJsonData.setSizeLimit(10000);
                    that.getView().setModel(oJsonData, "modeloCtaMayor");
                    sap.ui.core.BusyIndicator.hide();
                },
                error: function (oError) {
                    sap.ui.core.BusyIndicator.hide();
                }
            });
        },

        fnSrvOrdenCO: function()
        {

            sap.ui.core.BusyIndicator.show(0);
            var that = this;
            var oModel = this.getOwnerComponent().getModel("sapServiceOrdenCO");
            let sPath = "/OrdenCO";
            oModel.read(sPath, {
                success: function (oRet, oResponse) {
                    var datos = oResponse.data;
                    var oJsonData = new sap.ui.model.json.JSONModel();
                    oJsonData.setData(datos);
                    oJsonData.setSizeLimit(2000);
                    that.getView().setModel(oJsonData, "modeloOrden");
                    sap.ui.core.BusyIndicator.hide();
                },
                error: function (oError) {
                    sap.ui.core.BusyIndicator.hide();
                }
            });
        },

        fnSrvClaseDocumento: function()
        {

            sap.ui.core.BusyIndicator.show(0);
            var that = this;
            var oModel = this.getOwnerComponent().getModel("sapServiceClaseDoc");
            let sPath = "/ClaseDoc";
            oModel.read(sPath, {
                success: function (oRet, oResponse) {
                    var datos = oResponse.data;
                    var oJsonData = new sap.ui.model.json.JSONModel();
                    oJsonData.setData(datos);
                    that.getView().setModel(oJsonData, "modeloClaseDoc");
                    sap.ui.core.BusyIndicator.hide();
                },
                error: function (oError) {
                    sap.ui.core.BusyIndicator.hide();
                }
            });
        },

        fnSrvCuentaMayor: function()
        {

            sap.ui.core.BusyIndicator.show(0);
            var that = this;
            var oModel = this.getOwnerComponent().getModel("sapServiceClaseDoc");
            let sPath = "/ClaseDoc";
            oModel.read(sPath, {
                success: function (oRet, oResponse) {
                    var datos = oResponse.data;
                    var oJsonData = new sap.ui.model.json.JSONModel();
                    oJsonData.setData(datos);
                    that.getView().setModel(oJsonData, "modeloCuentaMayor");
                    sap.ui.core.BusyIndicator.hide();
                },
                error: function (oError) {
                    sap.ui.core.BusyIndicator.hide();
                }
            });
        },

        fnRevalidar: function(oEvent)
        {

            sap.ui.core.BusyIndicator.show(0);

            var oModelo = new sap.ui.model.json.JSONModel();
            this.getView().setModel(oModelo, "modeloValidaciones");

            this.getView().getModel("modeloValidaciones").refresh();



           let obj = oEvent.getSource().getBindingContext().getObject();

            var that = this;
            var oModel = this.getOwnerComponent().getModel("sapServiceCheckDTE");
   
            var sPath = oModel.createKey("/CheckDTESet", {
                Sociedad: obj.Sociedad,
                IdDTE : obj.IdDTE
            });

            oModel.read(sPath, {
                success: function (oRet, oResponse) {
                    var datos = oResponse.data;
             
                    that._desplegarValidaciones(datos.Checks, that.getView().getModel("modeloDataValidaciones").getData());

                    sap.ui.core.BusyIndicator.hide();
                },
                error: function (oError) {
                    sap.ui.core.BusyIndicator.hide();
                }
            });


        },
        _validarContabFi: function(oData)
        {
            let sMensajes = "";
            let bStatus = true;
            oData.SociedadState ="None";oData.FechaDocState ="None";
            oData.FechaContabState ="None";oData.TipoDocState ="None";
            oData.ReferenciaState ="None";oData.ViaPagoState ="None";oData.ProveedorState ="None";

            if(oData.CodProveedor == ""){
                oData.ProveedorState ="Error";
                sMensajes = sMensajes+"Debe completar Proveedor \n"; bStatus = false;
            }
            if(oData.Sociedad == ""){
                oData.SociedadState ="Error";
                sMensajes = sMensajes+"Debe completar Sociedad \n"; bStatus = false;
            }
            if(oData.FechaDocumento == ""){
                oData.FechaDocState ="Error";
                sMensajes = sMensajes+"Debe completar Fecha Documento \n"; bStatus = false;
            }
            if(oData.FechaContab == ""){
                oData.FechaContabState ="Error";
                sMensajes = sMensajes+"Debe completar Fecha Contabilizacion \n"; bStatus = false;
            }
            if(oData.TipoDoc == ""){
                oData.TipoDocState ="Error";
                sMensajes = sMensajes+"Debe completar Tipo Documento \n"; bStatus = false;
            }
            if(oData.Referencia == ""){
                oData.ReferenciaState ="Error";
                sMensajes = sMensajes+"Debe completar Referencia \n"; bStatus = false;
            }
            /*
            if(oData.ViaPago == ""){
                oData.ViaPagoState ="Error";
                sMensajes = sMensajes+"Debe completar Via de Pago \n"; bStatus = false;
            }
            */

            //Validar asientos
            sMensajes = sMensajes+" \n";
            


            if(oData.Asientos.length === 0){
                sMensajes = sMensajes+"Debe existir al menos un asiento contable\n"; bStatus = false;
            }

            /*

            const oResultD = oData.Asientos.filter((obj) => obj.IndDH ===  "D");
            const oResultH = oData.Asientos.filter((obj) => obj.IndDH ===  "H");

            if(oResultD.length === 0 || oResultH.length === 0){
                sMensajes = sMensajes+"Debe existir al menos un asiento contable\n"; bStatus = false;
            }
            let iSumD = 0;
            for(let ele in oResultD){
                let iImporte = parseInt(oResultD[ele].Importe, 10);
                iSumD = iSumD + iImporte;
            }

            let iSumH = 0;
            for(let ele in oResultH){
                let iImporte = parseInt(oResultH[ele].Importe, 10);
                iSumH = iSumH + iImporte;
            }

            if(iSumH !== iSumD){
                sMensajes = sMensajes+"Los importes al debe y haber deben estar cuadrados \n"; bStatus = false;

            }
            */
            
            

            if(!bStatus)
            {
                MessageBox.error(sMensajes);
            }
            return  bStatus;

        },

        fnEnviarContabilizacion: function(oEvent) {
        
            let oEvents = oEvent;

            this.oDialogContabFi.then(function (oDialog) {

                let oData = oDialog.getModel("contab").getData();

               if(this._validarContabFi(oData))
               {
                
                    this.fnSrvContabFB60(oData, this.getView().getModel("modeloData").getData().IdDTE, this.getView().getModel("modeloData").getData().CodProveedor);
               }

               oDialog.getModel("contab").refresh();
        
                oDialog.open();
            }.bind(this));


        },

        fnContabilizar: function(oEvent) {

          //   this.getView().getModel("modeloData").getData();
          let oDataDoc = this.getView().getModel("modeloData").getData();
   

          this.getOwnerComponent().getModel().refresh();

            //TODO
          if(this.estadoRechazo == "X") {
            MessageBox.error("Documento se encuentra rechazado");
            return;
          }

          if(this.estadoContabilizado == "X") {
            MessageBox.error("Documento ya se encuentra contabilizado");
            return;
          }
            
          if(oDataDoc.StatusContab === "03") {
            MessageBox.error("Documento ya se encuentra contabilizado");
            return;
          }

          if(oDataDoc.Evento === "R") {
            MessageBox.error("Documento se encuentra rechazado");
            return;
          }

          
          if(oDataDoc.reglasOkStatus === 1) {
         // if(false) {
            MessageBox.error("Documento no cumple las reglas");
            return;
          }

          this.fnSrvViaPago();
          this.fnSrvClaseDocumento();
          this.fnSrvCtaMayor(oDataDoc.Sociedad);
          this.fnSrvIndImp();

          this.fnSrvOrdenCO();



          let oRef = this.getView().getModel("modeloData").getData().to_Referencias.results;

          const result = oRef.filter((obj) => obj.CodTipoDocRef ===  "801" && obj.Folio !==  ""  );

          // CAMBIO SOLICITADO POR JUDITH MOLINA Y RONIBERG MENDOZA 02.06.2025
          // if(result.length > 0){
          if(oDataDoc.Modulo == "MM") {

            if (!this.oRejectDialog) {
                let dFecha = new Date();
                let sMes = parseInt(dFecha.getMonth())+1;
                let sFecha = dFecha.getDate()+"-"+ sMes +"-"+dFecha.getFullYear();

                let oItem = new sap.ui.core.Item({text: "{modeloIndImp2>IndicadoImpto} - {modeloIndImp2>Descripcion}",  key:"{modeloIndImp2>IndicadoImpto}"});

                //TODO: QUITAR INDICADOR DE IMPUESTO PORQUE SE DETERMINA CON LOS DATOS DE LA ORDEN DE COMPRA
				this.oRejectDialog = new sap.m.Dialog({
					title: "Completar información",
					type: "Message",
					content: [
						new sap.m.Label({
							text: "Fecha de Contabilizacion",
							labelFor: "fechaContab"
						}),  

                                  
						new sap.m.DatePicker("fechaContab", {
							width: "100%",
                            value : sFecha,
                            displayFormat : "dd-MM-yyyy"           
                            
						})
					],


					beginButton: new sap.m.Button({
						type: "Emphasized",
						text: "Confirmar",
						press: function () {
							var sIndImp = "0";
                            var dFechaContab = sap.ui.getCore().byId("fechaContab").getDateValue();
                            
                          
                            if(sap.ui.getCore().byId("fechaContab").getDateValue()===null){

                                let dFecha;
                                let sDia = sap.ui.getCore().byId("fechaContab").getValue().split("-")[0];
                                let sMes = sap.ui.getCore().byId("fechaContab").getValue().split("-")[1];
                                let sAnio = sap.ui.getCore().byId("fechaContab").getValue().split("-")[2];

                                dFecha = new Date(sAnio+"-"+sMes+"-"+sDia+" 00:00");

                                dFechaContab = dFecha;

                            }
                            //formato YYYY-MES-DD
                          //  let dFecha = new Date(sFechaContab);
                            this.fnSrvContabMiro(oDataDoc.TipoDte,oDataDoc.IdDTE,dFechaContab,sIndImp,oDataDoc.CodProveedor);


							this.oRejectDialog.close();
                            this.oRejectDialog.destroy();
                            this.oRejectDialog = null;

						}.bind(this)
					}),
					endButton: new sap.m.Button({
						text: "Cancelar",
						press: function () {
							this.oRejectDialog.close();
                            this.oRejectDialog.destroy();
                            this.oRejectDialog = null;
						}.bind(this)
					})
				});
			}

			this.oRejectDialog.open();


          }
          else{


            let bContinuar = false;

                for(let ele in oDataDoc.to_Parametrizaciones.results)
                {
                    if(oDataDoc.to_Parametrizaciones.results[ele].Parametro === "FB60MAN" && oDataDoc.to_Parametrizaciones.results[ele].activo)
                    {
                        bContinuar = true;
                    }
                }

                if(bContinuar)
                {
                    var oView = this.getView();
                    if (!this.oDialogContabFi) {
                        this.oDialogContabFi = Fragment.load({
                            id: this.getView().getId(),
                            name: "cl.seidor.vitafoods.fe.zmonrecepfel.ext.fragment.extContabFi",
                            controller: this
                        }).then(function(oDialog){
                            oView.addDependent(oDialog);
                        return oDialog;
                        });
                    }

                    let oModel = this.getView().getModel("modeloData").getData();
                    let centroCosto = oModel.CentroCosto;
                    let cuentaMayor = oModel.CuentaMayor;

                    this.oDialogContabFi.then(function (oDialog) {

                        var oJsonData2 = new sap.ui.model.json.JSONModel();
                        oJsonData2.setData({"results":[{"Value":"S", "Descripcion": "Debe"}, {"Value":"H", "Descripcion": "Haber"}]});
                        oDialog.setModel(oJsonData2, "modeloDH");

                        
                    var oJsonData = new sap.ui.model.json.JSONModel();
                    let aDatosAsiento = [];
                    let oDatos = {};
                    oDatos.Sociedad = oModel.Sociedad;
                    oDatos.FechaDocumento = oModel.FechaEmision;
                    oDatos.FechaContab = "";
                    oDatos.TextoCabecera = "";
                    // oDatos.TipoDoc = oModel.TipoDocCont;
                    oDatos.TipoDoc = oModel.TipoDocumento;
                    oDatos.Referencia = oModel.Folio;
                    oDatos.ViaPago = "";
                    oDatos.contab = ""; //no se usa al parecer
                    oDatos.Importe = oModel.MontoTotal;
                    oDatos.calc_impto = true; 
                    oDatos.CodProveedor = oModel.CodProveedor; 
                    oDatos.Moneda = oModel.Moneda; 
                    
                    

                    /*
                    let oDatoAsiento = {};
                   
                    oDatoAsiento.CuentaMayor = oModel.CodProveedor;
                    oDatoAsiento.IndDH = "H";
                    oDatoAsiento.Importe = oModel.MontoTotal;
                    oDatoAsiento.IndImp = "";
                    oDatoAsiento.CentroCosto = "";
                    oDatoAsiento.Moneda = oModel.Moneda;
                    oDatoAsiento.OrderId = "";
                    oDatoAsiento.Asignacion = "";
                    aDatosAsiento.push(oDatoAsiento);
                    
                    if(oModel.MontoNeto != "0"){
                        let oDatoAsiento2 = {};
                        oDatoAsiento2.CuentaMayor = "";
                        oDatoAsiento2.IndDH = "D";
                        oDatoAsiento2.Importe = oModel.MontoNeto;
                        oDatoAsiento2.IndImp = "";
                        oDatoAsiento2.CentroCosto = "";
                        oDatoAsiento2.Moneda = oModel.Moneda;
                        oDatoAsiento2.OrderId = "";
                        oDatoAsiento2.Asignacion = "";
                        aDatosAsiento.push(oDatoAsiento2);
                    }
                    */

                  

                    

        

                    if(oModel.MontoIva != "0"){
                        let oDatoAsiento4 = {};
                        // oDatoAsiento4.CuentaMayor = oModel.CodProveedor;
                        oDatoAsiento4.CuentaMayor = cuentaMayor;
                        oDatoAsiento4.IndDH = "S";
                        oDatoAsiento4.Importe = oModel.MontoNeto;
                        oDatoAsiento4.IndImp = "";
                        oDatoAsiento4.CentroCosto = centroCosto;
                        // oDatoAsiento4.CentroCosto = "";
                        oDatoAsiento4.Moneda = oModel.Moneda;
                        oDatoAsiento4.OrderId = "";
                        oDatoAsiento4.Asignacion = oModel.Folio;
                        aDatosAsiento.push(oDatoAsiento4);

                        if(oDataDoc.TipoDte == '33') {
                            oDatoAsiento4.IndImp = "C1";
                            oDatos.calc_impto = true; 
                        } else if(oDataDoc.TipoDte == '34') {
                            oDatoAsiento4.IndImp = "C0";
                            oDatos.calc_impto = false;
                        }

                        if(oDatos.TipoDoc == "KH") {
                            oDatoAsiento4.IndDH = "H";
                        }

                        // NUEVO CAMBIO SOLICITADO 16.04.2025
                        oDatoAsiento4.IndImp = "C1";

                    }
                    else{
                        let oDatoAsiento3 = {};
                        // oDatoAsiento3.CuentaMayor = "";
                        oDatoAsiento3.CuentaMayor = cuentaMayor;
                        oDatoAsiento3.IndDH = "S";
                        oDatoAsiento3.Importe = oModel.MontoTotal;
                        oDatoAsiento3.IndImp = "C4";
                        oDatoAsiento3.CentroCosto = centroCosto;
                        // oDatoAsiento3.CentroCosto = "";
                        oDatoAsiento3.Moneda = oModel.Moneda;
                        oDatoAsiento3.OrderId = "";
                        oDatoAsiento3.Asignacion = oModel.Folio;
                        aDatosAsiento.push(oDatoAsiento3);

                        if(oDataDoc.TipoDte == '33') {
                            oDatoAsiento3.IndImp = "C1";
                            oDatos.calc_impto = true; 
                        } else if(oDataDoc.TipoDte == '34') {
                            oDatoAsiento3.IndImp = "C0";
                            oDatos.calc_impto = false;
                        }

                        if(oDatos.TipoDoc == "KH") {
                            oDatoAsiento3.IndDH = "H";
                        }

                    // NUEVO CAMBIO SOLICITADO 16.04.2025
                        oDatoAsiento3.IndImp = "C0";
                    }
                    

                    oDatos.Asientos = aDatosAsiento;
                    
                    oJsonData.setData(oDatos);
                    oDialog.setModel(oJsonData, "contab");

                    
                  
                                
                    oDialog.open();
                }.bind(this));

                    
                }else{
                    MessageBox.error("Contabilización por FB60 no permitida");
                }
            }

        },


        fnCerrarDialogContab: function()
        {
            this.oDialogContabFi.then(function (oDialog) {
				oDialog.close();           
            }.bind(this));
        },


        fnRechazar: function(oEvent) {

            this.fnSrvMotRechazo();
            this.fnSrvMotEmail();

            

            let that = this;


            let obj = oEvent.getSource().getBindingContext().getObject();

            
            if(obj.diasVctoRechazo > 8)
            {
                MessageBox.error("No es posible Rechazar el documento ya que exceden los dias desde la fecha de recepción");
                return;
            }


            if (!this.oRechazarDialog) {

                let oItem = new sap.ui.core.Item({text: "{modeloMotivoRechazo>codigo} - {modeloMotivoRechazo>descripcion}",  key:"{modeloMotivoRechazo>codigo}"});

                let oItemMotEmail = new sap.ui.core.Item({text: "{modeloMotivoMail>CodigoMotivo} - {modeloMotivoMail>Descripcion}",  key:"{modeloMotivoMail>CodigoMotivo}"});

                
				this.oRechazarDialog = new sap.m.Dialog({
					title: "Completar información",
					type: "Message",
					content: [

                        new sap.m.Label({
							text: "Motivo de Rechazo",
							labelFor: "CodMot"
						}),

						new sap.m.Select("CodMot", {
							width: "100%",
                            change: function(oEvent) {
                                var sSelectedKey = oEvent.getSource().getSelectedKey(); // Código seleccionado
                                var oSelectEmail = sap.ui.getCore().byId("CodMotEmail");

                                if (oSelectEmail) {
                                    // Esperar un poco por si aún no se ha cargado
                                    setTimeout(function () {
                                        oSelectEmail.setSelectedKey(sSelectedKey);
                                    }, 100);
                                }
                            }
						}).bindAggregation("items", "modeloMotivoRechazo>/results", oItem),

                        new sap.m.Label({
							text: "Motivo de Email",
							labelFor: "CodMotEmail"
						}),

						new sap.m.Select("CodMotEmail", {
							width: "100%",
                            enabled: false
						}).bindAggregation("items", "modeloMotivoMail>/results", oItemMotEmail)
					],


					beginButton: new sap.m.Button({
						type: "Emphasized",
						text: "Confirmar",
						press: function () {
							var sCodRechazo = sap.ui.getCore().byId("CodMot").getSelectedItem().getKey();

                            var sCodMotivoEmail = sap.ui.getCore().byId("CodMotEmail").getSelectedItem().getKey();

                           // that.rechazarDocumento(oRut[0], oRut[1], obj.TipoDte, obj.Folio, "RCD", obj.IdDTE, sIndImp);

                            that.rechazarDocumento(obj.IdDTE, sCodMotivoEmail, "NAR", obj.Folio, obj.FechaEmision, obj.RutEmisor, obj.RutReceptor, obj.MontoTotal, "2", "Reclamo al Contenido del Documento", sCodRechazo, obj.TipoDte  );



							this.oRechazarDialog.close();
                            this.oRechazarDialog.destroy();
                            this.oRechazarDialog = null;

                            
						}.bind(this)
					}),
					endButton: new sap.m.Button({
						text: "Cancelar",
						press: function () {
							this.oRechazarDialog.close();
                            this.oRechazarDialog.destroy();
                            this.oRechazarDialog = null;
                            
						}.bind(this)
					})
				}, this);
			}

			this.oRechazarDialog.open();


/*

            MessageBox.confirm("¿Está seguro que desea rechazar este documento", {
                actions: [MessageBox.Action.YES, MessageBox.Action.NO],
                emphasizedAction: MessageBox.Action.YES,
                onClose: function (sAction) {
                    if (sAction == "YES"){

                        let oRut = obj.RutEmisor.split("-");
                        that.rechazarDocumento(oRut[0], oRut[1], obj.TipoDte, obj.Folio, "RCD", obj.IdDTE);

                    }
                    
                }
            });
            */




            

        },


        fnVerMenuReferencia: function(oEvent) {


            //   this.getView().getModel("modeloData").getData();
          let oParametros = this.getView().getModel("modeloData").getData().to_Parametrizaciones.results;
          let bContinuar = false;


          let oDataDoc = this.getView().getModel("modeloData").getData();
   

          if(oDataDoc.StatusContab === "03") {
            MessageBox.error("Documento ya se encuentra contabilizado");
            return;
          }



           
          for(let ele in oParametros)
          {
              if(oParametros[ele].Parametro === "EDITOC" && oParametros[ele].activo)
              {
                bContinuar = true;
              }
          }

          if(bContinuar){
            //Obtener proveedor
            this.srvObtenerOCProveedor(oEvent);

            var oView = this.getView();
            	// create dialog lazily
			if (!this.oMPDialog) {
				this.oMPDialog = Fragment.load({
                    id: this.getView().getId(),
					name: "cl.seidor.vitafoods.fe.zmonrecepfel.ext.fragment.extReferencias",
                    controller: this
				}).then(function(oDialog){
                    oView.addDependent(oDialog);
                   return oDialog;
                });
			}

			this.oMPDialog.then(function (oDialog) {

                let aArregloRef = {};
                aArregloRef.results = [];

                let aAr = this.getView().getModel("modeloData").getData().to_Referencias.results;
                for(var ele in aAr)
                {
                    let oPosRef = {};

                    oPosRef.NroLinea = aAr[ele].NroLinea;
                    oPosRef.DescTipoDocRef = aAr[ele].DescTipoDocRef;
                    oPosRef.CodTipoDocRef = aAr[ele].CodTipoDocRef;
                    oPosRef.FechaDocRef = aAr[ele].FechaDocRef;
                    oPosRef.RazonReferencia = aAr[ele].RazonReferencia;
                    oPosRef.Folio = aAr[ele].Folio;
                    oPosRef.nuevo = false;
                    oPosRef.editable = false;
                    oPosRef.modificado = false;
                    oPosRef.IdDTE = aAr[ele].IdDTE;
                    oPosRef.visibleSave = false; 
                    aArregloRef.results.push(oPosRef);

                }

                var oJsonData = new sap.ui.model.json.JSONModel();
                oJsonData.setData(aArregloRef);
                oDialog.setModel(oJsonData, "referencias");

				oDialog.open();
            }.bind(this));

          }else{
            MessageBox.error("No es posible la edicion de Ordenes de Compra");
          }


            
        },

        fnCerrarDialogRef: function()
        {
            this.oMPDialog.then(function (oDialog) {
				oDialog.close();           
            }.bind(this));
        },

        fnGuardarDialogRef: function(oEvent)
        {
            let oRef = oEvent.getSource().getBindingContext("referencias").getObject();

            if(oRef.FolioRef === "")
            {
                MessageBox.error("Debe seleccionar una orden de compra");

            }
            else{
                let sIdDTE = this.getView().getModel("modeloData").getData().IdDTE;

                this.oMPDialog.then(function (oDialog) {
    
    
                    let oModel = this.getOwnerComponent().getModel("sapServiceUpdateRef");
                    let sPath = "/ReferenciaDTESet";
    
                    let oEntry = {};
                    oEntry.FolioRef = oRef.Folio;
                    oEntry.TipoDocRef = oRef.CodTipoDocRef;
                    oEntry.IdDTE = sIdDTE;
                    oEntry.NroLinRef = oRef.NroLinea;
                    oEntry.Retorno = "";
    
                    if(oRef.nuevo){
                        oEntry.UpdFlag = "I";
                    }
                    else if(!oRef.nuevo && oRef.modificado){
                        oEntry.UpdFlag = "U";
                    }
    
                    this.fnActualizarReferencia(oEntry);
                    
    
    
                    oDialog.close();           
                }.bind(this));
            }

          
           
        },

        /*
        fnAddAsiento: function(oEvent)
        {
            this.oDialogContabFi.then(function (oDialog) {
                let oAsiento = {};
                oAsiento.CuentaMayor = "";
                oAsiento.IndDH = "";
                oAsiento.Importe = "";
                oAsiento.IndImp = "";
                oAsiento.CentroCosto = "";
                oAsiento.Moneda = "";
                
                oDialog.getModel("contab").getData().Asientos.push(oAsiento);
                oDialog.getModel("contab").refresh();                
            }.bind(this));
        }, */

        fnAddAsiento: function(oEvent) {
            this.oDialogContabFi.then(function (oDialog) {
                const oModel = oDialog.getModel("contab");
                const aAsientos = oModel.getData().Asientos;
        
                let oAsiento = {
                    CuentaMayor: "",
                    IndDH: "",
                    Importe: "",
                    IndImp: "",
                    CentroCosto: "",
                    Moneda: ""
                };
        
                // Si ya existe al menos una posición, copiamos los valores
                console.log(aAsientos);
                if (aAsientos.length > 0) {
                    const oPrimero = aAsientos[0];
                    console.log(oPrimero);
                    oAsiento.CuentaMayor = oPrimero.CuentaMayor;
                    oAsiento.IndDH = oPrimero.IndDH;
                    oAsiento.IndImp = oPrimero.IndImp;
                    oAsiento.Importe = null;
                }
        
                aAsientos.push(oAsiento);
                oModel.refresh();
            }.bind(this));
        },

        formatearImporte: function (importe, moneda) {
            if (importe === null || importe === undefined || importe === '') {
                return '';
            }
        
            // Puedes usar `NumberFormat` para aplicar formato moneda
            const oFormat = sap.ui.core.format.NumberFormat.getCurrencyInstance({
                showMeasure: false,
                decimals: 0
            });
        
            return oFormat.format(importe, moneda);
        },

        onImporteChange: function (oEvent) {
            const sNuevoValor = oEvent.getParameter("value");
            const oInput = oEvent.getSource();
        
            // Obtener el path del modelo (por ejemplo, /Importe)
            const sBindingPath = oInput.getBindingContext("contab").getPath();
            const oModel = oInput.getModel("contab");
        
            // Validar si es un número válido
            const fImporte = parseFloat(sNuevoValor.replace(/[^\d.-]/g, ''));
        
            if (!isNaN(fImporte)) {
                // Actualiza el modelo sin decimales
                oModel.setProperty(sBindingPath + "/Importe", fImporte);
        
                // Opcional: reescribe el valor formateado en el input (sin decimales)
                const oFormat = sap.ui.core.format.NumberFormat.getCurrencyInstance({
                    showMeasure: false,
                    decimals: 0
                });
        
                const sMoneda = oModel.getProperty(sBindingPath + "/Moneda") || '';
                const sFormateado = oFormat.format(fImporte, sMoneda);
        
                oInput.setValue(sFormateado);
            } else {
                // Si no es número válido, podrías borrar o dejar el valor
                oInput.setValue("");
                oModel.setProperty(sBindingPath + "/Importe", null);
            }
        },
        
        

        fnEliminarAsiento: function(oEvent)
        {
            let oRef = oEvent.getSource().getBindingContext("contab").getObject();
            console.log(oRef);
            var that = this;

            that.oDialogContabFi.then(function (oDialog) {
                
                let oAsientos = oDialog.getModel("contab").getData().Asientos;
                oRef.Eliminar = true;

                let aAsientosAux = [];

                for(let ele in oAsientos)
                {
                    if(!oAsientos[ele].Eliminar)
                    {
                        aAsientosAux.push(oAsientos[ele]);
                    }
                }
                oDialog.getModel("contab").getData().Asientos = aAsientosAux;
                oDialog.getModel("contab").refresh();

         
            }.bind(that));
         


        },


        fnAddReferencia: function(oEvent)
        {

            this.oMPDialog.then(function (oDialog) {

             
                let objReferencia = {};
                objReferencia.NroLinea = "";
                objReferencia.DescTipoDocRef = "Orden de Compra";
                objReferencia.CodTipoDocRef = "801";
                objReferencia.FechaDocRef = "";
                objReferencia.RazonReferencia = "";
                objReferencia.Folio = "";
                objReferencia.nuevo = true;
                objReferencia.IdDTE = "";
                objReferencia.modificado = false;

                oDialog.getModel("referencias").getData().results.push(objReferencia);
                oDialog.getModel("referencias").refresh();                


            }.bind(this));
        },

        fnEliminarRef: function(oEvent)
        {
            let oRef = oEvent.getSource().getBindingContext("referencias").getObject();

            var that = this;

            if(oRef.CodTipoDocRef === "801")
            {

                MessageBox.confirm("¿Está seguro que desea eliminar esta referencia", {
                    actions: [MessageBox.Action.YES, MessageBox.Action.NO],
                    emphasizedAction: MessageBox.Action.YES,
                    onClose: function (sAction) {
                        if (sAction == "YES"){

                            let sIdDTE = that.getView().getModel("modeloData").getData().IdDTE;
    
                            that.oMPDialog.then(function (oDialog) {
                
                
                                let oModel = that.getOwnerComponent().getModel("sapServiceUpdateRef");
                                let sPath = "/ReferenciaDTESet";
                
                                let oEntry = {};
                                oEntry.FolioRef = oRef.Folio;
                                oEntry.TipoDocRef = oRef.CodTipoDocRef;
                                oEntry.IdDTE = sIdDTE;
                                oEntry.NroLinRef = oRef.NroLinea;
                                oEntry.Retorno = "";
                                oEntry.UpdFlag = "D";
            
                
                                that.fnActualizarReferencia(oEntry);
                                
                
                
                                oDialog.close();           
                            }.bind(that));
                           
      
            


                        }
                        else{
                            
                            that.oMPDialog.then(function(oDialog) {
                                oDialog.close();
                            });
                        }
                    }
                });


         
                
            }
            else{
                MessageBox.error("Solo puede eliminar las referencias de Orden de Compra");
            }

        },

        fnEditarRef: function(oEvent)
        {
            let oRef = oEvent.getSource().getBindingContext("referencias").getObject();

            if(oRef.CodTipoDocRef === "801")
            {
                oRef.editable = true;
                oRef.modificado = true;
                oRef.visibleSave = true;
                
                this.oMPDialog.then(function (oDialog) {
                        oDialog.getModel("referencias").refresh();                    
                }.bind(this));
            }
            else{
                MessageBox.error("Solo puede editar las referencias de Orden de Compra");
            }
        },

        srvObtenerOCProveedor: function(oEvent)
        {

            let obj = oEvent.getSource().getBindingContext().getObject();
            var oModel = this.getOwnerComponent().getModel("sapServiceOCProveedor");
            var oJsonModel = new sap.ui.model.json.JSONModel();
            var that = this;

            var vNifFilter = new sap.ui.model.Filter("Proveedor", sap.ui.model.FilterOperator.EQ, obj.CodProveedor);
            
            oModel.read("/OrdenCompra", {
                filters: [vNifFilter],
                success: function (oData, oResponse) {
                    oJsonModel.setData(oData);
                    that.getView().setModel(oJsonModel, "modelOCProveedor");
                },
                error: function (oError) {
                    // Error Handling Here
                    console.log("rreroer" + oError);
                }
            }); 
           // https://vhunbds4ci.sap.feyc.cl:44300/sap/opu/odata/sap/ZCDS_C_TIPO_DTE_CDS/TipoDTE
        },

        
        fbSrvObtenerEM: function(pOrdenesCompra, pID) {

            var oModel = this.getOwnerComponent().getModel("sapServiceEmFact");
            var oJsonModel = new sap.ui.model.json.JSONModel();
            var that = this;
            
            // Filtros por OrdenCompra
            let aOrdenCompraFilters = pOrdenesCompra.map(function (oc) {
                return new sap.ui.model.Filter("OrdenCompra", sap.ui.model.FilterOperator.EQ, oc);
            });
            let ordenCompraFilter = new sap.ui.model.Filter({
                filters: aOrdenCompraFilters,
                and: false // OR entre OrdenCompra
            });
        
            // Filtros por IdDte
            let aIdDteFilters = pID.map(function (id) {
                return new sap.ui.model.Filter("IdDTE", sap.ui.model.FilterOperator.EQ, id);
            });
            let idDteFilter = new sap.ui.model.Filter({
                filters: aIdDteFilters,
                and: false // OR entre IdDte
            });
        
            // Filtro combinado: (OrdenCompra1 OR OrdenCompra2 ...) AND (IdDte1 OR IdDte2 ...)
            oModel.read("/DoctosMaterial", {
                filters: [ordenCompraFilter, idDteFilter],
                success: function (oData, oResponse) {
                    oJsonModel.setData(oData);
                    that.getView().setModel(oJsonModel, "modelEMFactura");
                    that.fnMostrarPopEM();
                },
                error: function (oError) {
                    console.error("Error al obtener documentos materiales:", oError);
                    sap.ui.core.BusyIndicator.hide();
                }
            });
        },




        onMaterialHelpRequest: function (oEvent) {

            this.sId = oEvent.getSource().getId();
            this.objWeno = oEvent.getSource().getBindingContext("referencias").getObject();

            var sInputValue = oEvent.getSource().getValue(),
                oView = this.getView();

            if (!this._pValueHelpDialog) {
                this._pValueHelpDialog = Fragment.load({
                    id: oView.getId(),
                    name: "cl.seidor.vitafoods.fe.zmonrecepfel.ext.fragment.extOrdenCompra",
                    controller: this
                }).then(function (oDialog) {
                    oView.addDependent(oDialog);
                    return oDialog;
                });
            }
            this._pValueHelpDialog.then(function(oDialog) {
                //oDialog.getBinding("items").filter([new Filter("OrdenCompra", FilterOperator.Contains, sInputValue)]);
                oDialog.open(sInputValue);
            });
        },

        onMaterialHelpClose: function (oEvent) {


            var sBindingContext = oEvent.getSource().getBindingContext();

            var sPath = sBindingContext.sPath; //this will return the row binding path for example "/results/1" 1 is row index

            // even you can get row data using below code if you need

            var rowData = sBindingContext.getObject();


            var aContexts = oEvent.getParameter("selectedContexts");

            if (aContexts && aContexts.length) {
                let sOrdenCompra = oEvent.getParameter("selectedContexts").map(function (oContext) { return oContext.getObject().OrdenCompra; }).join();

                          
               // oEvent.getSource().getBindingContext().getObject();
               this.objWeno.Folio = sOrdenCompra;
             //   this.getOwnerComponent().getModel("referencias").refresh();


                this.oMPDialog.then(function (oDialog) {

            
                    oDialog.getModel("referencias").refresh();                


                }.bind(this));
                     
            }

          },
        _mergeBatchCreate: function (oModel, sEntity, oEntry) {
            return new Promise((resolve, reject) => {
                oModel.create(sEntity, oEntry, {
                    groupId: "batchCreate",
                    merge: true
                })  
            })
        },

        _submitMergeCreate: function(oModel){

            var that = this;
            return new Promise((resolve, reject) => {
                oModel.submitChanges({
                    groupId: "batchCreate",
                    success: function (oData) {
                        resolve(oData);
                    },
                    error: function (oError) {
                        reject(oError)
                    }
                });
            })
            
        },

        fn_factory: function() {
            let that = this;
            // sap.ui.core.BusyIndicator.show(0);
    
            var oModel = this.getOwnerComponent().getModel("srvFactoring");
            var sPath = "/CesionDTESet";

            let idDTE = that.getView().getModel("modeloData").getData().IdDTE;
    
            let oEntry = {};
            oEntry.IdDTE = idDTE;
     
            oModel.create(sPath, oEntry, {
                method: "POST",
    
                success: function (oRet, oResponse) {
                    var datos = oResponse.data;
            
                    
                    if(datos.TipoMensaje == "S"){
                        MessageBox.success(datos.Mensaje);
                    }else{
                        MessageBox.information(datos.Mensaje);
                    }
    
                    sap.ui.core.BusyIndicator.hide();
                },
                error: function (oError) {
    
                    MessageBox.error("Ha ocurrido un error con el servicio: \n"+ oError.responseText);
                    sap.ui.core.BusyIndicator.hide();
                }
            });
        },
    };
});