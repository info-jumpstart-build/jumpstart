
using System;


namespace jumptest
{
   
    public interface IOpRoleMapUserLogic : IOpRoleMapLogic
    {
        // User-defined methods
    }

    public class OpRoleMapUserLogic : OpRoleMapLogic, IOpRoleMapUserLogic
    {
        public OpRoleMapUserLogic()
        {
           
        }
        
    }
}

